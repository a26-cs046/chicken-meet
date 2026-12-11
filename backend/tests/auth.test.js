import { beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcrypt';
import request from 'supertest';

const { prisma } = vi.hoisted(() => ({
  prisma: {
    user: { findUnique: vi.fn() },
    authentication: {
      create: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn()
    }
  }
}));

vi.mock('../src/config/prisma.js', () => ({ prisma }));

import app from '../src/app.js';

const password = 'correct-password';
const admin = {
  id: 'admin-id',
  name: 'Admin Warung',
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
  });

  it('logs in, rotates refresh tokens, and revokes only the logged-out session', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ name: admin.name, password });

    expect(login.status).toBe(200);
    expect(login.body.data.user).toEqual({
      id: admin.id,
      name: admin.name,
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
      .send({ name: admin.name, password });

    const logout = await request(app)
      .delete('/api/v1/auth/logout')
      .send({ refreshToken: refreshed.body.data.refreshToken });
    expect(logout.status).toBe(200);
    expect(prisma.authentication.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'session-1',
        userId: admin.id,
        refreshToken: refreshed.body.data.refreshToken,
        revokedAt: null
      },
      data: { revokedAt: expect.any(Date) }
    });

    expect((await request(app)
      .put('/api/v1/auth/refresh')
      .send({ refreshToken: refreshed.body.data.refreshToken })).status).toBe(401);
    expect((await request(app)
      .put('/api/v1/auth/refresh')
      .send({ refreshToken: secondLogin.body.data.refreshToken })).status).toBe(200);
  });

  it('rejects invalid credentials', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ name: admin.name, password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(prisma.authentication.create).not.toHaveBeenCalled();
  });
});
