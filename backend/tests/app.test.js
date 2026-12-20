import request from 'supertest';
import app from '../src/app.js';

describe('Server test', () => {
  it('should return 404 for non-existing route', async () => {
    const res = await request(app).get('/404');
    expect(res.statusCode).toEqual(404);
    expect(res.body).toHaveProperty('status', 'failed');
    expect(res.body).toHaveProperty('error');
    expect(res.body).toHaveProperty('message', 'Route not found');
  });
});
