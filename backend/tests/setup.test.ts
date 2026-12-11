import request from 'supertest';
import app from '../src/app';

describe('Backend workspace configuration', () => {
  it('initializes Express app and handles unmatched routes via Supertest', async () => {
    const response = await request(app).get('/__setup_probe__');
    expect(response.status).toBe(404);
  });
});
