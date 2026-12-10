import { beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcrypt';
import request from 'supertest';

const { prisma } = vi.hoisted(() => ({
  prisma: {
    user: { findUnique: vi.fn() },
    authentication: {
      create: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn()
    }
  }
}));

vi.mock('../src/config/prisma.js', () => ({ prisma }));

import app from '../src/app.js';

const password = 'correct-password';
const admin = {
  id: 'admin-id',
  email: 'admin@example.com',
  role: 'admin',
  passwordHash: bcrypt.hashSync(password, 10)
};
let sessions;

describe('Admin authentication', () => {
  beforeEach(() => {
    process.env.ACCESS_TOKEN_KEY = 'test-access-token-key';
    process.env.REFRESH_TOKEN_KEY = 'test-refresh-token-key';
    sessions = [];
    prisma.user.findUnique.mockReset().mockResolvedValue(admin);
    prisma.authentication.create.mockReset().mockImplementation(async ({ data }) => {
      const session = { id: `session-${sessions.length + 1}`, ...data, revokedAt: null };
      sessions.push(session);
      return session;
    });
    prisma.authentication.findFirst.mockReset().mockImplementation(async ({ where }) => {
      const session = sessions.find((item) =>
        !item.revokedAt &&
        item.refreshToken === where.refreshToken &&
        (!where.userId || item.userId === where.userId)
      );
      if (!session) return null;
      return { ...session, user: admin };
    });
    prisma.authentication.updateMany.mockReset().mockImplementation(async ({ where, data }) => {
      const session = sessions.find((item) =>
        !item.revokedAt && item.id === where.id && item.refreshToken === where.refreshToken
      );
      if (!session) return { count: 0 };
      Object.assign(session, data);
      return { count: 1 };
    });
    prisma.authentication.deleteMany.mockReset().mockImplementation(async ({ where }) => {
      const matching = sessions.filter((item) => item.userId === where.userId);
      sessions = sessions.filter((item) => item.userId !== where.userId);
      return { count: matching.length };
    });
  });

  it('logs in, rotates refresh tokens, and deletes all user tokens on logout', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password });

    expect(login.status).toBe(200);
    expect(login.body.data.user).toEqual({
      id: admin.id,
      email: admin.email,
      role: 'admin'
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
      .send({ email: admin.email, password });

    const logout = await request(app)
      .delete('/api/v1/auth/logout')
      .send({ refreshToken: refreshed.body.data.refreshToken });
    expect(logout.status).toBe(200);
    expect(prisma.authentication.deleteMany).toHaveBeenCalledWith({
      where: { userId: admin.id }
    });

    expect((await request(app)
      .put('/api/v1/auth/refresh')
      .send({ refreshToken: refreshed.body.data.refreshToken })).status).toBe(401);
    expect((await request(app)
      .put('/api/v1/auth/refresh')
      .send({ refreshToken: secondLogin.body.data.refreshToken })).status).toBe(401);
  });

  it('rejects invalid credentials', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(prisma.authentication.create).not.toHaveBeenCalled();
  });
});
