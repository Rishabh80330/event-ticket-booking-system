import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './httpClient';
import { listUpcomingEvents, searchEvents } from './eventsApi';
import { clearAuthSession, saveAuthSession } from '../auth/authStorage';

function createValidToken(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: 'user-1',
      role: 'user',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${payload}.sig`;
}

const sampleEvent = {
  id: 'evt-1',
  eventCode: 'EVT-2026-01',
  name: 'Neon Horizon Concert',
  venue: 'Grand Arena',
  category: 'concert',
  dateTime: '2026-12-25T19:00:00.000Z',
  ticketPrice: 99.5,
  seatsAvailable: 120,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};

describe('eventsApi', () => {
  beforeEach(() => {
    localStorage.clear();
    saveAuthSession({
      token: createValidToken(),
      user: {
        id: 'user-1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      },
    });
  });

  afterEach(() => {
    clearAuthSession();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('fetches upcoming events with the authenticated Bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const events = await listUpcomingEvents();

    expect(events).toEqual([sampleEvent]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/events$/);
    expect(init.method).toBe('GET');
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toMatch(/^Bearer /);
  });

  it('searches events using exact backend query parameters and omits blank filters', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const events = await searchEvents({
      name: '  Horizon ',
      venue: 'Arena',
      category: 'concert',
      startDate: '2026-12-20',
      endDate: '2026-12-30',
      minPrice: '50',
      maxPrice: '150',
    });

    expect(events).toEqual([sampleEvent]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [rawUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsedUrl = new URL(rawUrl);
    expect(parsedUrl.pathname).toBe('/api/events/search');
    expect(parsedUrl.searchParams.get('name')).toBe('Horizon');
    expect(parsedUrl.searchParams.get('venue')).toBe('Arena');
    expect(parsedUrl.searchParams.get('category')).toBe('concert');
    expect(parsedUrl.searchParams.get('startDate')).toBe('2026-12-20T00:00:00.000Z');
    expect(parsedUrl.searchParams.get('endDate')).toBe('2026-12-30T23:59:59.999Z');
    expect(parsedUrl.searchParams.get('minPrice')).toBe('50');
    expect(parsedUrl.searchParams.get('maxPrice')).toBe('150');

    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toMatch(/^Bearer /);
  });

  it('handles empty event arrays cleanly', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const events = await searchEvents({ name: 'Nonexistent', venue: '', category: '' });

    expect(events).toEqual([]);
    const [rawUrl] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsedUrl = new URL(rawUrl);
    expect(parsedUrl.searchParams.get('name')).toBe('Nonexistent');
    expect(parsedUrl.searchParams.has('venue')).toBe(false);
    expect(parsedUrl.searchParams.has('category')).toBe(false);
  });

  it('throws ApiError and clears session on 401 unauthorized responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid or expired authentication token.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listUpcomingEvents()).rejects.toMatchObject({
      name: ApiError.name,
      status: 401,
      message: 'Invalid or expired authentication token.',
    });
    expect(localStorage.getItem('eventease_auth')).toBeNull();
  });
});
