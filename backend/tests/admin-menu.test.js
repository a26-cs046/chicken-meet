import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

const testId = randomUUID();
const adminId = randomUUID();
const menuId = randomUUID();
const missingMenuId = randomUUID();
const accessTokenKey = 'admin-menu-test-access-key';
let accessToken;

describe('PATCH /api/v1/admin/menus/:menuId/availability', () => {
  beforeAll(async () => {
    process.env.ACCESS_TOKEN_KEY = accessTokenKey;

    await prisma.user.create({
      data: {
        id: adminId,
        name: `Admin menu test ${testId}`,
        passwordHash: 'unused',
        role: 'admin',
      },
    });

    accessToken = jwt.sign({ id: adminId }, accessTokenKey);
    await prisma.authentication.create({
      data: {
        userId: adminId,
        accessToken,
        refreshToken: randomUUID(),
      },
    });

    await prisma.menu.create({
      data: {
        id: menuId,
        name: `Availability test menu ${testId}`,
        category: 'Test',
        price: 100,
      },
    });
  });

  afterAll(async () => {
    await prisma.menu.deleteMany({ where: { id: menuId } });
    await prisma.authentication.deleteMany({ where: { userId: adminId } });
    await prisma.user.deleteMany({ where: { id: adminId } });
    await prisma.$disconnect();
  });

  it('updates availability for an authenticated admin', async () => {
    const response = await request(app)
      .patch(`/api/v1/admin/menus/${menuId}/availability`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ isAvailable: false });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'success',
      success: true,
      message: 'Menu availability updated successfully',
    });

    const updatedMenu = await prisma.menu.findUnique({ where: { id: menuId } });
    expect(updatedMenu.isAvailable).toBe(false);
  });

  it('returns 404 when the menu does not exist', async () => {
    const response = await request(app)
      .patch(`/api/v1/admin/menus/${missingMenuId}/availability`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ isAvailable: false });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Menu not found');
  });
});
