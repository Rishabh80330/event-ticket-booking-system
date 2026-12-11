import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createHttpClient } from './httpClient';

describe('httpClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('attaches JSON headers and Bearer token on authenticated requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = createHttpClient({
      baseUrl: 'http://localhost:5000/api',
      getToken: () => 'jwt-token-123',
      onUnauthorized: vi.fn(),
    });

    const data = await client.request<{ ok: boolean }>('/events', { method: 'GET' });

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:5000/api/events');
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('Authorization')).toBe('Bearer jwt-token-123');
  });

  it('omits Authorization header when getToken returns null without skipAuth', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = createHttpClient({
      baseUrl: 'http://localhost:5000/api',
      getToken: () => null,
      onUnauthorized: vi.fn(),
    });

    const data = await client.request<{ events: unknown[] }>('/events', { method: 'GET' });

    expect(data).toEqual({ events: [] });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('Authorization')).toBeNull();
  });

  it('omits Authorization header when skipAuth is true even if a token exists', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ token: 'abc' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = createHttpClient({
      baseUrl: 'http://localhost:5000/api/',
      getToken: () => 'jwt-token-123',
      onUnauthorized: vi.fn(),
    });

    await client.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'a@b.com', password: 'Password123!' }),
      skipAuth: true,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:5000/api/auth/login');
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBeNull();
  });

  it('throws ApiError with HTTP status and server message on error responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Not enough seats available.' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = createHttpClient({
      baseUrl: 'http://localhost:5000/api',
      getToken: () => 'jwt-token-123',
      onUnauthorized: vi.fn(),
    });

    await expect(
      client.request('/events/1/book', {
        method: 'POST',
        body: JSON.stringify({ tickets: 5 }),
      })
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      message: 'Not enough seats available.',
    });
  });

  it('invokes onUnauthorized on protected 401 responses but not on skipAuth 401 responses', async () => {
    const onUnauthorized = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Invalid email or password.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Invalid or expired authentication token.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const client = createHttpClient({
      baseUrl: 'http://localhost:5000/api',
      getToken: () => 'expired-token',
      onUnauthorized,
    });

    await expect(
      client.request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'a@b.com', password: 'wrong' }),
        skipAuth: true,
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(client.request('/bookings/me', { method: 'GET' })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
