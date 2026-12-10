import { randomUUID } from 'node:crypto';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

const menuId = randomUUID();
const idempotencyKey = `vitest-idempotency-${randomUUID()}`;

describe('Order and recommendation API', () => {
  beforeAll(async () => {
    await prisma.menu.create({
      data: {
        id: menuId,
        name: 'Temporary idempotency test menu',
        category: 'Test',
        price: 100,
      },
    });
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { idempotencyKey } });
    await prisma.menu.deleteMany({ where: { id: menuId } });
    await prisma.$disconnect();
  });

  it('requires an idempotency key to create an order', async () => {
    const response = await request(app)
      .post('/api/v1/orders')
      .send({
        customerName: 'Test Customer',
        whatsappNumber: '',
        orderType: 'DINE_IN',
        paymentMethod: 'CASH',
        items: [{ menuId: '00000000-0000-4000-8000-000000000001', quantity: 1 }],
      });

    expect(response.statusCode).toBe(400);
    expect(response.body).toMatchObject({
      status: 'failed',
      message: 'Idempotency-Key header required',
    });
  });

  it('creates only one order and print job when the same key is retried', async () => {
    const payload = {
      customerName: 'Idempotency Test',
      whatsappNumber: '',
      orderType: 'DINE_IN',
      paymentMethod: 'CASH',
      items: [{ menuId, quantity: 1 }],
    };

    const firstResponse = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', idempotencyKey)
      .send(payload);
    const retryResponse = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', idempotencyKey)
      .send(payload);

    expect(firstResponse.statusCode).toBe(201);
    expect(retryResponse.statusCode).toBe(201);
    expect(firstResponse.body.data.order.id).toBe(retryResponse.body.data.order.id);
    expect(firstResponse.body.data.order.printJob.id).toBe(
      retryResponse.body.data.order.printJob.id
    );

    const [orderCount, persistedOrder] = await Promise.all([
      prisma.order.count({ where: { idempotencyKey } }),
      prisma.order.findUnique({
        where: { idempotencyKey },
        include: { printJob: true },
      }),
    ]);

    expect(orderCount).toBe(1);
    expect(persistedOrder.printJob).not.toBeNull();
    expect(await prisma.printJob.count({ where: { orderId: persistedOrder.id } })).toBe(1);
  });

  it('rejects an empty cart', async () => {
    const response = await request(app)
      .post('/api/v1/recommendations')
      .send({ cartItems: [] });

    expect(response.statusCode).toBe(400);
  });
});
