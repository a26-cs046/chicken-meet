import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import bcrypt from 'bcrypt';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

const password = 'correct-password';
const testId = randomUUID();
const accessTokenKey = 'auth-test-access-key';
const refreshTokenKey = 'auth-test-refresh-key';
let admin;

describe('Admin authentication', () => {
  beforeAll(async () => {
    process.env.ACCESS_TOKEN_KEY = accessTokenKey;
    process.env.REFRESH_TOKEN_KEY = refreshTokenKey;

    admin = await prisma.user.create({
      data: {
        name: `Admin auth test ${testId}`,
        role: 'admin',
        passwordHash: await bcrypt.hash(password, 10),
      },
    });
  });

  afterAll(async () => {
    if (admin) {
      await prisma.authentication.deleteMany({ where: { userId: admin.id } });
      await prisma.user.delete({ where: { id: admin.id } });
    }
    await prisma.$disconnect();
  });

  it('logs in, rotates refresh tokens, and revokes only the logged-out session', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ name: admin.name, password });

    expect(login.status).toBe(200);
    expect(login.body.data.user).toEqual({
      id: admin.id,
      name: admin.name,
      role: 'admin',
    });
    const firstRefreshToken = login.body.data.refreshToken;

    const refreshed = await request(app)
      .put('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken });

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.refreshToken).not.toBe(firstRefreshToken);
    expect((await request(app)
      .put('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken })).status).toBe(401);

    const secondLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ name: admin.name, password });

    const logout = await request(app)
      .delete('/api/v1/auth/logout')
      .send({ refreshToken: refreshed.body.data.refreshToken });
    expect(logout.status).toBe(200);

    const loggedOutSession = await prisma.authentication.findFirst({
      where: { userId: admin.id, refreshToken: refreshed.body.data.refreshToken },
    });
    expect(loggedOutSession.revokedAt).toBeInstanceOf(Date);

    expect((await request(app)
      .put('/api/v1/auth/refresh')
      .send({ refreshToken: refreshed.body.data.refreshToken })).status).toBe(401);
    expect((await request(app)
      .put('/api/v1/auth/refresh')
      .send({ refreshToken: secondLogin.body.data.refreshToken })).status).toBe(200);
  });

  it('rejects invalid credentials without creating a session', async () => {
    const sessionCount = await prisma.authentication.count({
      where: { userId: admin.id },
    });
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ name: admin.name, password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(await prisma.authentication.count({
      where: { userId: admin.id },
    })).toBe(sessionCount);
  });
});
