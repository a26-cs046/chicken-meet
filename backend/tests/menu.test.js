import app from '../src/app.js';
import request from 'supertest';

describe("GET /api/v1/menus", () => {
  it("returns 200 with correct response", async () => {
    const res = await request(app).get("/api/v1/menus");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: "success",
      success: true,
      message: 'Get menu successed',
      data: { listMenu: expect.any(Array) },
    });
  });

  it("each item has required fields", async () => {
    const res = await request(app).get("/api/v1/menus");
    const [item] = res.body.data.listMenu;

    expect(item).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      category: expect.any(String),
      price: expect.any(Number),
      variantsJson: {
        sauces: expect.any(Array),
        can_add_rice: expect.any(Boolean),
      },
      isAvailable: expect.any(Boolean),
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });
});   