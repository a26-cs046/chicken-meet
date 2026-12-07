import app from '../src/app.js';
import request from 'supertest';

describe('API Endpoints', () => {
  it('should return a welcome message for the root endpoint', async () => {
    const res = await request(app)
      .get('/api/v1/')
      .set('Accept', 'application/json');

    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.statusCode).toEqual(200);
    expect(res.body).toEqual({
      message: 'Mercon API is now listening...',
    });
  });
});
