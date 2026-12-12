import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAuthSession, saveAuthSession } from '../auth/authStorage';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  updateEvent,
  uploadEventPoster,
} from './eventsApi';
import { ApiError } from './httpClient';

function createValidAdminToken(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: 'admin-1',
      role: 'admin',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${payload}.sig`;
}

const sampleCreatedEvent = {
  id: 'evt-new-1',
  eventCode: 'EVT-IND-2027',
  name: 'Indie Horizon Live',
  venue: 'Bengaluru Arena',
  category: 'concert',
  dateTime: '2027-05-20T18:30:00.000Z',
  ticketPrice: 1499,
  seatsAvailable: 200,
  createdAt: '2026-12-12T10:00:00.000Z',
  updatedAt: '2026-12-12T10:00:00.000Z',
};

describe('eventsApi — admin operations', () => {
  beforeEach(() => {
    localStorage.clear();
    saveAuthSession({
      token: createValidAdminToken(),
      user: {
        id: 'admin-1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
      },
    });
  });

  afterEach(() => {
    clearAuthSession();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('creates an event via POST /api/events with Bearer token and returns the created event', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ event: sampleCreatedEvent }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const input = {
      eventCode: 'EVT-IND-2027',
      name: 'Indie Horizon Live',
      venue: 'Bengaluru Arena',
      category: 'concert',
      dateTime: '2027-05-20T18:30:00.000Z',
      ticketPrice: 1499,
      seatsAvailable: 200,
    };

    const event = await createEvent(input);

    expect(event).toEqual(sampleCreatedEvent);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/events$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual(input);

    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toMatch(/^Bearer /);
  });

  it('throws ApiError on 400, 403, and 409 responses when creating an event', async () => {
    const cases = [
      { status: 400, message: 'Event dateTime must be in the future.' },
      { status: 403, message: 'Insufficient permissions.' },
      { status: 409, message: 'An event with this event code already exists.' },
    ];

    for (const testCase of cases) {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: testCase.message }), {
          status: testCase.status,
          headers: { 'Content-Type': 'application/json' },
        })
      );
      vi.stubGlobal('fetch', fetchMock);

      await expect(
        createEvent({
          eventCode: 'EVT-IND-2027',
          name: 'Indie Horizon Live',
          venue: 'Bengaluru Arena',
          category: 'concert',
          dateTime: '2027-05-20T18:30:00.000Z',
          ticketPrice: 1499,
          seatsAvailable: 200,
        })
      ).rejects.toMatchObject({
        name: ApiError.name,
        status: testCase.status,
        message: testCase.message,
      });
    }
  });

  it('updates an event via PUT /api/events/:id and returns the updated event', async () => {
    const updatedEvent = {
      ...sampleCreatedEvent,
      name: 'Indie Horizon Extended',
      ticketPrice: 1799,
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ event: updatedEvent }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await updateEvent('evt-new-1', {
      name: 'Indie Horizon Extended',
      ticketPrice: 1799,
    });

    expect(result).toEqual(updatedEvent);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/events\/evt-new-1$/);
    expect(init.method).toBe('PUT');
    expect(JSON.parse(String(init.body))).toEqual({
      name: 'Indie Horizon Extended',
      ticketPrice: 1799,
    });
  });

  it('throws ApiError on 404 and 409 when updating an event', async () => {
    for (const testCase of [
      { status: 404, message: 'Event not found.' },
      { status: 409, message: 'An event with this event code already exists.' },
    ]) {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: testCase.message }), {
          status: testCase.status,
          headers: { 'Content-Type': 'application/json' },
        })
      );
      vi.stubGlobal('fetch', fetchMock);

      await expect(updateEvent('evt-new-1', { name: 'Updated' })).rejects.toMatchObject({
        name: ApiError.name,
        status: testCase.status,
        message: testCase.message,
      });
    }
  });

  it('deletes an event via DELETE /api/events/:id and handles 409 booking conflicts', async () => {
    const deleteOkMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Event deleted successfully.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', deleteOkMock);

    await expect(deleteEvent('evt-new-1')).resolves.toEqual({
      message: 'Event deleted successfully.',
    });
    const [url, init] = deleteOkMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/events\/evt-new-1$/);
    expect(init.method).toBe('DELETE');

    const conflictMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ message: 'Cannot delete an event with confirmed upcoming bookings.' }),
        {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );
    vi.stubGlobal('fetch', conflictMock);

    await expect(deleteEvent('evt-new-1')).rejects.toMatchObject({
      name: ApiError.name,
      status: 409,
      message: 'Cannot delete an event with confirmed upcoming bookings.',
    });
  });

  it('adds seats via POST /api/events/:id/add-seats and clears session on 401', async () => {
    const withMoreSeats = {
      ...sampleCreatedEvent,
      seatsAvailable: 250,
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ event: withMoreSeats }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const updated = await addEventSeats('evt-new-1', 50);
    expect(updated).toEqual(withMoreSeats);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/events\/evt-new-1\/add-seats$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ seats: 50 });

    const unauthorizedMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid or expired authentication token.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', unauthorizedMock);

    await expect(addEventSeats('evt-new-1', 10)).rejects.toMatchObject({
      name: ApiError.name,
      status: 401,
    });
    expect(localStorage.getItem('eventease_auth')).toBeNull();
  });

  it('uploads event poster multipart FormData via POST /api/events/poster with Bearer auth and progress callback', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ posterUrl: '/uploads/posters/uploaded-banner.webp' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const file = new File([new Uint8Array([0x52, 0x49, 0x46, 0x46])], 'banner.webp', {
      type: 'image/webp',
    });
    const progressValues: number[] = [];

    const result = await uploadEventPoster(file, {
      onProgress: (percent) => progressValues.push(percent),
    });

    expect(result).toEqual({ posterUrl: '/uploads/posters/uploaded-banner.webp' });
    expect(progressValues.length).toBeGreaterThanOrEqual(2);
    expect(progressValues[progressValues.length - 1]).toBe(100);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/events\/poster$/);
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('poster')).toBe(file);

    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toMatch(/^Bearer /);
    // Browser must auto-generate multipart boundary without forcing application/json
    expect(headers.get('Content-Type')).toBeNull();

    const errorMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Unsupported image format.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', errorMock);

    await expect(uploadEventPoster(file)).rejects.toMatchObject({
      name: ApiError.name,
      status: 400,
      message: 'Unsupported image format.',
    });
  });
});
