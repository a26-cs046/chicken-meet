import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

const testId = randomUUID();
const adminId = randomUUID();
const orderId = randomUUID();
const idempotencyKey = `admin-order-test-${testId}`;
const accessTokenKey = 'admin-order-test-access-key';
let accessToken;

describe('Admin order API', () => {
  beforeAll(async () => {
    process.env.ACCESS_TOKEN_KEY = accessTokenKey;

    await prisma.user.create({
      data: {
        id: adminId,
        name: `Admin test ${testId}`,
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

    await prisma.order.create({
      data: {
        id: orderId,
        idempotencyKey,
        queueNumber: `T${testId.slice(0, 8)}`,
        queueDate: new Date('2026-12-12T00:00:00.000Z'),
        customerName: 'Admin order test',
        whatsappNumber: '',
        orderType: 'DINE_IN',
        paymentMethod: 'CASH',
        totalPrice: 100,
        status: 'RECEIVED',
      },
    });
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { id: orderId } });
    await prisma.authentication.deleteMany({ where: { userId: adminId } });
    await prisma.user.deleteMany({ where: { id: adminId } });
    await prisma.$disconnect();
  });

  it('gets admin orders', async () => {
    const response = await request(app)
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.orders).toContainEqual(
      expect.objectContaining({ id: orderId, status: 'RECEIVED' })
    );
  });

  it('updates an order status', async () => {
    const response = await request(app)
      .patch(`/api/v1/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ status: 'PREPARING' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: orderId,
      status: 'PREPARING',
    });

    const updatedOrder = await prisma.order.findUnique({ where: { id: orderId } });
    expect(updatedOrder.status).toBe('PREPARING');
  });
});
