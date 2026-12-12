import request from 'supertest';
import app from '../src/app';

describe('Backend workspace configuration', () => {
  it('initializes Express app and handles unmatched routes via Supertest', async () => {
    const response = await request(app).get('/__setup_probe__');
    expect(response.status).toBe(404);
  });

  it('exposes GET /api/health returning HTTP 200 without sensitive details', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      service: 'eventease-api',
    });
  });
});
