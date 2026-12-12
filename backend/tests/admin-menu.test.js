import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';

const { prisma } = vi.hoisted(() => ({
  prisma: {
    authentication: { findFirst: vi.fn() },
    menu: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('../src/config/prisma.js', () => ({ prisma }));

import app from '../src/app.js';

const uuid = randomUUID();

describe('PATCH /api/v1/admin/menus/:menuId/availability', () => {
  beforeEach(() => {
    process.env.ACCESS_TOKEN_KEY = 'test-access-token-key';
    prisma.authentication.findFirst.mockReset().mockResolvedValue({
      user: { id: uuid, name: 'Admin Warung', role: 'admin' },
    });
    prisma.menu.findUnique.mockReset().mockResolvedValue({ id: 'menu-id' });
    prisma.menu.update.mockReset().mockResolvedValue({
      id: 'menu-id',
      isAvailable: false,
    });
  });

  it('should update availability for an authenticated admin', async () => {
    const token = jwt.sign({ id: uuid }, process.env.ACCESS_TOKEN_KEY);
    const response = await request(app)
      .patch('/api/v1/admin/menus/menu-id/availability')
      .set('Authorization', `Bearer ${token}`)
      .send({ isAvailable: false });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'success',
      success: true,
      message: 'Menu availability updated successfully',
    });
    expect(prisma.menu.update).toHaveBeenCalledWith({
      where: { id: 'menu-id' },
      data: { isAvailable: false },
    });
  });

  it('should return 404 when the menu does not exist', async () => {
    prisma.menu.findUnique.mockResolvedValueOnce(null);
    const token = jwt.sign({ id: uuid }, process.env.ACCESS_TOKEN_KEY);
    const response = await request(app)
      .patch('/api/v1/admin/menus/missing-menu/availability')
      .set('Authorization', `Bearer ${token}`)
      .send({ isAvailable: false });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Menu not found');
    expect(prisma.menu.update).not.toHaveBeenCalled();
  });
});
