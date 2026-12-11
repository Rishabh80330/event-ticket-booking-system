import request from 'supertest';
import { createApp } from '../../src/app';

describe('CORS configuration', () => {
  const originalCorsOrigin = process.env.CORS_ORIGIN;
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }

    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  it('allows the configured frontend origin on standard and preflight requests', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173';
    const app = createApp();

    const getRes = await request(app)
      .get('/__cors_probe__')
      .set('Origin', 'http://localhost:5173');

    expect(getRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const preflightRes = await request(app)
      .options('/api/events')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Authorization,Content-Type');

    expect(preflightRes.status).toBe(204);
    expect(preflightRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(preflightRes.headers['access-control-allow-headers']).toContain('Authorization');
  });

  it('allows each trimmed origin when CORS_ORIGIN contains multiple origins', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173, https://eventease.example.com';
    const app = createApp();

    const response = await request(app)
      .get('/__cors_probe__')
      .set('Origin', 'https://eventease.example.com');

    expect(response.headers['access-control-allow-origin']).toBe('https://eventease.example.com');
  });

  it('rejects disallowed origins by omitting Access-Control-Allow-Origin', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173';
    const app = createApp();

    const response = await request(app)
      .get('/__cors_probe__')
      .set('Origin', 'https://malicious.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('does not allow arbitrary origins when CORS_ORIGIN is missing in production', async () => {
    delete process.env.CORS_ORIGIN;
    process.env.NODE_ENV = 'production';
    const app = createApp();

    const response = await request(app)
      .get('/__cors_probe__')
      .set('Origin', 'https://any-origin.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(response.headers['access-control-allow-origin']).not.toBe('*');
  });

  it('continues serving non-browser requests without an Origin header', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173';
    const app = createApp();

    const response = await request(app).get('/__cors_probe__');

    expect(response.status).toBe(404);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
