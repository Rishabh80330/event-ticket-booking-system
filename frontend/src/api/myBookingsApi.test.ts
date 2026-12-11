import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAuthSession, saveAuthSession } from '../auth/authStorage';
import { cancelBooking, getMyBookings } from './bookingsApi';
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

const sampleConfirmedBooking = {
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
};

describe('bookingsApi — booking history & cancellation', () => {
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

  it('fetches authenticated user bookings via GET /api/bookings/me with Bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ bookings: [sampleConfirmedBooking] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const bookings = await getMyBookings();

    expect(bookings).toEqual([sampleConfirmedBooking]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/bookings\/me$/);
    expect(init.method).toBe('GET');

    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toMatch(/^Bearer /);
  });

  it('returns an empty list when the user has no bookings', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ bookings: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const bookings = await getMyBookings();
    expect(bookings).toEqual([]);
  });

  it('clears session and throws ApiError on 401 when fetching bookings', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid or expired authentication token.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(getMyBookings()).rejects.toMatchObject({
      name: ApiError.name,
      status: 401,
      message: 'Invalid or expired authentication token.',
    });
    expect(localStorage.getItem('eventease_auth')).toBeNull();
  });

  it('cancels a booking via POST /api/bookings/:id/cancel and returns updated booking + restored seats', async () => {
    const cancelledResponse = {
      booking: {
        ...sampleConfirmedBooking,
        status: 'cancelled' as const,
        cancelledAt: '2026-12-13T09:00:00.000Z',
      },
      seatsAvailable: 50,
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(cancelledResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await cancelBooking('bkg-1');

    expect(result).toEqual(cancelledResponse);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/bookings\/bkg-1\/cancel$/);
    expect(init.method).toBe('POST');

    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toMatch(/^Bearer /);
  });

  it('throws ApiError for 400 started-event, 403 non-owner, 404 missing, and 409 already-cancelled errors', async () => {
    const cases = [
      { status: 400, message: 'Cannot cancel a booking after the event has started.' },
      { status: 403, message: 'You do not have permission to cancel this booking.' },
      { status: 404, message: 'Booking not found.' },
      { status: 409, message: 'Booking is already cancelled.' },
    ];

    for (const testCase of cases) {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: testCase.message }), {
          status: testCase.status,
          headers: { 'Content-Type': 'application/json' },
        })
      );
      vi.stubGlobal('fetch', fetchMock);

      await expect(cancelBooking('bkg-1')).rejects.toMatchObject({
        name: ApiError.name,
        status: testCase.status,
        message: testCase.message,
      });
    }
  });

  it('clears session and throws ApiError on 401 when cancelling a booking', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Authentication required.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(cancelBooking('bkg-1')).rejects.toMatchObject({
      name: ApiError.name,
      status: 401,
      message: 'Authentication required.',
    });
    expect(localStorage.getItem('eventease_auth')).toBeNull();
  });
});
