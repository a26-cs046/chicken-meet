import { describe, expect, it } from 'vitest';
import request from 'supertest';

// const aiServiceUrl = process.env.AI_SERVICE_URL || 'https://mercon-ai.gssa.my.id/api/v1';
// process.env.AI_SERVICE_URL = aiServiceUrl;

const { default: app } = await import('../src/app.js');

describe('GET /api/v1/menus/search', () => {
  it('returns matching menus from the AI service', async () => {
    const response = await request(app)
      .get('/api/v1/menus/search')
      .query({ q: 'klt mrcn' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'success',
      success: true,
      data: {
        menus: {
          search_results: expect.any(Array),
          total: expect.any(Number),
        },
      },
    });
    expect(response.body.data.menus.message).toContain('menu yang cocok');

    for (const result of response.body.data.menus.search_results) {
      expect(typeof result.fuzzyMatched).toBe('boolean');
    }
  });

  it('returns recommendations as search results when no menu is found', async () => {
    const response = await request(app)
      .get('/api/v1/menus/search')
      .query({ q: 'zzzz' });

    expect(response.status).toBe(200);
    const { menus } = response.body.data;
    expect(menus.is_fallback).toBe(true);
    expect(menus.message).toContain('tidak ditemukan');
    expect(menus.search_results.map(({ fuzzyMatched, ...result }) => result))
      .toEqual(menus.recommendations);
  });
});
