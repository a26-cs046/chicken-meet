import { randomUUID } from 'node:crypto';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

const menuId = randomUUID();
const usedIdempotencyKeys = [];

const makeIdempotencyKey = () => {
  const key = `vitest-idempotency-${randomUUID()}`;
  usedIdempotencyKeys.push(key);
  return key;
};

describe('Order and recommendation API', () => {
  beforeAll(async () => {
    await prisma.menu.create({
      data: {
        id: menuId,
        name: 'Temporary idempotency test menu',
        category: 'Test',
        price: 100,
        variantsJson: {
          sauces: ['Saus', 'Sambal Mercon', 'Sambal Matah', 'Bumbu Woku'],
          can_add_rice: true,
        },
      },
    });
  });

  afterAll(async () => {
    await prisma.order.deleteMany({
      where: { idempotencyKey: { in: usedIdempotencyKeys } },
    });
    await prisma.menu.deleteMany({ where: { id: menuId } });
    await prisma.$disconnect();
  });

  const newOrder = {
    customerName: 'Test Customer',
    whatsappNumber: '6281234567890',
    orderType: 'TAKE_AWAY',
    paymentMethod: 'QRIS',
    items: [{ menuId, quantity: 1 }],
  };

  it('requires an idempotency key to create an order', async () => {
    const response = await request(app)
      .post('/api/v1/orders')
      .send({ ...newOrder });

    expect(response.statusCode).toBe(400);
    expect(response.body).toMatchObject({
      status: 'failed',
      message: 'Idempotency-Key header required',
    });
  });

  it('creates only one order and one print job on rapid double submit', async () => {
    const idempotencyKey = makeIdempotencyKey();
    const payload = {
      ...newOrder,
      customerName: 'Rapid Double Submit Test',
    };

    const [rs1, rs2, rs3] = await Promise.all([
      request(app).post('/api/v1/orders').set('Idempotency-Key', idempotencyKey).send(payload),
      request(app).post('/api/v1/orders').set('Idempotency-Key', idempotencyKey).send(payload),
      request(app).post('/api/v1/orders').set('Idempotency-Key', idempotencyKey).send(payload),
    ]);

    expect(rs1.statusCode).toBe(201);
    expect(rs2.statusCode).toBe(201);
    expect(rs3.statusCode).toBe(201);

    // all responses should have the same both order ID and print job ID
    expect(rs1.body.data.order.id).toBe(rs2.body.data.order.id);
    expect(rs1.body.data.order.id).toBe(rs3.body.data.order.id);
    expect(rs1.body.data.order.printJob.id).toBe(rs2.body.data.order.printJob.id);
    expect(rs1.body.data.order.printJob.id).toBe(rs3.body.data.order.printJob.id);

    const orderCount = await prisma.order.count({ where: { idempotencyKey } });
    expect(orderCount).toBe(1);

    const printJobCount = await prisma.printJob.count({
      where: { order: { idempotencyKey } },
    });
    expect(printJobCount).toBe(1);
  });

  it('creates only one order and print job when the same key is retried', async () => {
    const idempotencyKey = makeIdempotencyKey();
    const payload = {
      ...newOrder,
      customerName: 'Idempotency Test',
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

  it('rejects TAKE_AWAY with CASH', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send({ ...newOrder, paymentMethod: 'CASH' });

    expect(res.statusCode).toBe(400);
  });

  it('rejects TAKE_AWAY without whatsappNumber', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send({ ...newOrder, whatsappNumber: '' });

    expect(res.statusCode).toBe(400);
  });

  it('rejects DINE_IN + CASH without tableNumber', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send({ ...newOrder, orderType: 'DINE_IN', paymentMethod: 'CASH' });

    expect(res.statusCode).toBe(400);
  });

  it('rejects QRIS with tableNumber', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send({ ...newOrder, tableNumber: 'T1' });

    expect(res.statusCode).toBe(400);
  });

  it('rejects empty items array', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send({ ...newOrder, items: [] });

    expect(res.statusCode).toBe(400);
  });

  it('rejects invalid menuId format', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send({ ...newOrder, items: [{ menuId: 67, quantity: 1 }] });

    expect(res.statusCode).toBe(400);
  });

  it('accepts valid TAKE_AWAY + QRIS', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send(newOrder);

    expect(res.statusCode).toBe(201);
  });

  it('accepts valid DINE_IN + CASH with table', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send({
        ...newOrder,
        orderType: 'DINE_IN',
        paymentMethod: 'CASH',
        tableNumber: 'T5',
      });

    expect(res.statusCode).toBe(201);
  });

  it('accepts selectedVariant on variant menu', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Idempotency-Key', makeIdempotencyKey())
      .send({
        ...newOrder,
        items: [{
          menuId,
          quantity: 2,
          selectedVariant: { sauces: ['Sambal Mercon'], can_add_rice: true },
        }],
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.order.orderItems[0].selectedVariantJson).toEqual({
      sauces: ['Sambal Mercon'],
      can_add_rice: true,
    });
  });
});
