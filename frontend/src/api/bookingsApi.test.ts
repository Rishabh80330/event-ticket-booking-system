import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAuthSession, saveAuthSession } from '../auth/authStorage';
import { bookEventTickets } from './bookingsApi';
import { ApiError } from './httpClient';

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

const sampleBookingResponse = {
  booking: {
    id: 'bkg-1',
    user: 'user-1',
    event: 'evt-1',
    eventSnapshot: {
      eventCode: 'DEMO-KA-2026',
      name: 'Karan Aujla — Demo Concert',
      venue: 'Demo Arena, Delhi NCR',
      category: 'concert',
      dateTime: '2027-02-20T18:30:00.000Z',
      ticketPrice: 1250,
    },
    tickets: 2,
    totalPrice: 2500,
    bookedAt: '2026-12-12T10:00:00.000Z',
    status: 'confirmed' as const,
    cancelledAt: null,
  },
  seatsAvailable: 48,
};

describe('bookingsApi', () => {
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

  it('books tickets via POST /api/events/:id/book with Bearer token and returns booking + remaining seats', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(sampleBookingResponse), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await bookEventTickets('evt-1', 2);

    expect(result).toEqual(sampleBookingResponse);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/events\/evt-1\/book$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ tickets: 2 });

    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toMatch(/^Bearer /);
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('throws ApiError with HTTP 400 when ticket validation or past-event check fails', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'tickets must be a positive whole integer.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(bookEventTickets('evt-1', 0)).rejects.toMatchObject({
      name: ApiError.name,
      status: 400,
      message: 'tickets must be a positive whole integer.',
    });
  });

  it('throws ApiError with HTTP 404 when the event does not exist', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Event not found.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(bookEventTickets('missing-evt', 1)).rejects.toMatchObject({
      name: ApiError.name,
      status: 404,
      message: 'Event not found.',
    });
  });

  it('throws ApiError with HTTP 409 when available seats are insufficient', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Not enough seats available.' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(bookEventTickets('evt-1', 10)).rejects.toMatchObject({
      name: ApiError.name,
      status: 409,
      message: 'Not enough seats available.',
    });
  });

  it('throws ApiError and clears auth session on 401 unauthorized responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid or expired authentication token.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(bookEventTickets('evt-1', 1)).rejects.toMatchObject({
      name: ApiError.name,
      status: 401,
      message: 'Invalid or expired authentication token.',
    });
    expect(localStorage.getItem('eventease_auth')).toBeNull();
  });
});
