import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { saveAuthSession } from '../auth/authStorage';
import { ProtectedRoute } from '../auth/RouteGuards';
import type { EventDto } from '../types/api';
import EventDetailsPage from './EventDetailsPage';

function createValidToken(role: 'user' | 'admin' = 'user'): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: 'user-1',
      role,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${payload}.sig`;
}

function futureIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

function signInTestUser(role: 'user' | 'admin' = 'user') {
  saveAuthSession({
    token: createValidToken(role),
    user: {
      id: 'user-1',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role,
    },
  });
}

type RouterInitialEntry = string | { pathname: string; state?: unknown };

function renderEventDetailsRoute(initialEntry: RouterInitialEntry = '/events/evt-1') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/events" element={<div>Events Dashboard Page</div>} />
            <Route path="/events/:id" element={<EventDetailsPage />} />
            <Route path="/bookings" element={<div>My Bookings Page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const sampleUpcomingEvent: EventDto = {
  id: 'evt-1',
  eventCode: 'DEMO-KA-2026',
  name: 'Karan Aujla — Demo Concert',
  venue: 'Demo Arena, Delhi NCR',
  category: 'concert',
  dateTime: futureIso(10),
  ticketPrice: 1250,
  seatsAvailable: 5,
  createdAt: pastIso(2),
  updatedAt: pastIso(1),
};

const sampleSoldOutEvent: EventDto = {
  ...sampleUpcomingEvent,
  id: 'evt-soldout',
  eventCode: 'EVT-SOLDOUT-1',
  name: 'Sold Out Acoustic Session',
  seatsAvailable: 0,
};

const sampleStartedEvent: EventDto = {
  ...sampleUpcomingEvent,
  id: 'evt-started',
  eventCode: 'EVT-STARTED-1',
  name: 'Already Started Festival',
  dateTime: pastIso(1),
  seatsAvailable: 20,
};

describe('EventDetailsPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users to /login without fetching events', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('resolves event details from GET /api/events on direct URL access or browser refresh', async () => {
    signInTestUser();

    let resolveFetch!: (value: Response) => void;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');

    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);

    resolveFetch(
      new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();
    expect(screen.getByText(sampleUpcomingEvent.eventCode)).toBeInTheDocument();
    expect(screen.getByText(sampleUpcomingEvent.venue)).toBeInTheDocument();
    expect(screen.getByText(/^concert$/i)).toBeInTheDocument();
    expect(screen.getByText(/5 seats left/i)).toBeInTheDocument();
    expect(screen.getAllByText(/₹\s*1,250\.00/).length).toBeGreaterThan(0);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/events$/);
    expect(init.method).toBe('GET');
  });

  it('renders immediately from route state and syncs updated seat count on refresh', async () => {
    signInTestUser();

    const refreshedEvent: EventDto = {
      ...sampleUpcomingEvent,
      seatsAvailable: 3,
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [refreshedEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute({
      pathname: '/events/evt-1',
      state: { event: sampleUpcomingEvent },
    });

    expect(screen.getByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();

    expect(await screen.findByText(/3 seats left/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows a recoverable not-found state with navigation back to /events when the event is absent', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-unknown');

    expect(await screen.findByText(/not found|no longer available/i)).toBeInTheDocument();
    const backLink = screen.getByRole('link', { name: /back to events|upcoming events/i });
    await user.click(backLink);

    expect(await screen.findByText('Events Dashboard Page')).toBeInTheDocument();
  });

  it('shows a recoverable error alert when loading events fails and retries cleanly', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Unable to reach events service.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to reach events service.');
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('updates live INR total and validates ticket quantity bounds before calling booking API', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');
    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/ticket quantity/i) as HTMLInputElement;
    const decreaseBtn = screen.getByRole('button', { name: /decrease ticket quantity/i });
    const increaseBtn = screen.getByRole('button', { name: /increase ticket quantity/i });

    expect(qtyInput.value).toBe('1');
    expect(decreaseBtn).toBeDisabled();

    await user.click(increaseBtn);
    expect(qtyInput.value).toBe('2');
    expect(decreaseBtn).toBeEnabled();
    expect(screen.getByText(/₹\s*2,500\.00/)).toBeInTheDocument();

    // Clamp / reject invalid quantity greater than available seats (5)
    await user.clear(qtyInput);
    await user.type(qtyInput, '9');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/between 1 and 5|cannot exceed available seats/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Reject zero or negative ticket quantity without sending booking request
    await user.clear(qtyInput);
    await user.type(qtyInput, '0');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 1|positive whole/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('books tickets, disables submit while pending, renders confirmation, and updates remaining seats', async () => {
    signInTestUser();
    const user = userEvent.setup();

    let resolveBooking!: (value: Response) => void;
    const bookingPromise = new Promise<Response>((resolve) => {
      resolveBooking = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockReturnValueOnce(bookingPromise);
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');
    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /increase ticket quantity/i }));

    const confirmBtn = screen.getByRole('button', { name: /confirm booking/i });
    await user.click(confirmBtn);

    expect(confirmBtn).toBeDisabled();

    resolveBooking(
      new Response(
        JSON.stringify({
          booking: {
            id: 'bkg-12345',
            user: 'user-1',
            event: 'evt-1',
            eventSnapshot: {
              eventCode: sampleUpcomingEvent.eventCode,
              name: sampleUpcomingEvent.name,
              venue: sampleUpcomingEvent.venue,
              category: sampleUpcomingEvent.category,
              dateTime: sampleUpcomingEvent.dateTime,
              ticketPrice: sampleUpcomingEvent.ticketPrice,
            },
            tickets: 2,
            totalPrice: 2500,
            bookedAt: new Date().toISOString(),
            status: 'confirmed',
            cancelledAt: null,
          },
          seatsAvailable: 3,
        }),
        {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/bkg-12345/)).toBeInTheDocument();
    expect(screen.getByText(/3 seats left/i)).toBeInTheDocument();
    expect(screen.getAllByText(/₹\s*2,500\.00/).length).toBeGreaterThan(0);

    const [, bookingInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(bookingInit.method).toBe('POST');
    expect(JSON.parse(String(bookingInit.body))).toEqual({ tickets: 2 });

    const confirmationPanel = screen.getByRole('region', { name: /booking confirmation/i });
    expect(within(confirmationPanel).getByRole('link', { name: /my bookings/i })).toHaveAttribute(
      'href',
      '/bookings'
    );
    expect(screen.getByRole('link', { name: /browse events|back to events/i })).toHaveAttribute(
      'href',
      '/events'
    );
  });

  it('disables booking controls for sold-out events and already-started events', async () => {
    signInTestUser();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleSoldOutEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = renderEventDetailsRoute('/events/evt-soldout');
    expect(await screen.findByRole('heading', { name: sampleSoldOutEvent.name })).toBeInTheDocument();
    expect(screen.getAllByText(/sold out/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /confirm booking|sold out/i })).toBeDisabled();
    unmount();

    const staleStartedFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', staleStartedFetch);

    renderEventDetailsRoute({
      pathname: '/events/evt-started',
      state: { event: sampleStartedEvent },
    });

    expect(screen.getByRole('heading', { name: sampleStartedEvent.name })).toBeInTheDocument();
    expect(screen.getAllByText(/event started|booking closed/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /confirm booking|booking closed/i })).toBeDisabled();
  });

  it('displays 400 and 404 booking errors cleanly without clearing page context', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Cannot book tickets for a past or started event.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Event not found.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');
    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot book tickets for a past or started event.'
    );

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found.');
  });

  it('displays 409 conflict alert and refreshes seat availability via GET /api/events', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const reducedSeatsEvent: EventDto = {
      ...sampleUpcomingEvent,
      seatsAvailable: 1,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Not enough seats available.' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [reducedSeatsEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');
    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /increase ticket quantity/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough seats available.');
    await waitFor(() => {
      expect(screen.getByText('1 seat left')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('prevents duplicate POST booking requests on rapid synchronous form submissions', async () => {
    signInTestUser();

    let resolveBooking!: (value: Response) => void;
    const bookingPromise = new Promise<Response>((resolve) => {
      resolveBooking = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockReturnValueOnce(bookingPromise);
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');
    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();

    const bookingForm = screen.getByLabelText(/ticket quantity/i).closest('form')!;
    fireEvent.submit(bookingForm);
    fireEvent.submit(bookingForm);

    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolveBooking(
      new Response(
        JSON.stringify({
          booking: {
            id: 'bkg-once',
            user: 'user-1',
            event: 'evt-1',
            eventSnapshot: {
              eventCode: sampleUpcomingEvent.eventCode,
              name: sampleUpcomingEvent.name,
              venue: sampleUpcomingEvent.venue,
              category: sampleUpcomingEvent.category,
              dateTime: sampleUpcomingEvent.dateTime,
              ticketPrice: sampleUpcomingEvent.ticketPrice,
            },
            tickets: 1,
            totalPrice: 1250,
            bookedAt: new Date().toISOString(),
            status: 'confirmed',
            cancelledAt: null,
          },
          seatsAvailable: 4,
        }),
        {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
  });

  it('ignores older delayed background GET responses after a booking updates seatsAvailable', async () => {
    signInTestUser();
    const user = userEvent.setup();

    let resolveBackgroundGet!: (value: Response) => void;
    const backgroundGetPromise = new Promise<Response>((resolve) => {
      resolveBackgroundGet = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(backgroundGetPromise)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            booking: {
              id: 'bkg-fresh',
              user: 'user-1',
              event: 'evt-1',
              eventSnapshot: {
                eventCode: sampleUpcomingEvent.eventCode,
                name: sampleUpcomingEvent.name,
                venue: sampleUpcomingEvent.venue,
                category: sampleUpcomingEvent.category,
                dateTime: sampleUpcomingEvent.dateTime,
                ticketPrice: sampleUpcomingEvent.ticketPrice,
              },
              tickets: 2,
              totalPrice: 2500,
              bookedAt: new Date().toISOString(),
              status: 'confirmed',
              cancelledAt: null,
            },
            seatsAvailable: 3,
          }),
          {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute({
      pathname: '/events/evt-1',
      state: { event: sampleUpcomingEvent },
    });

    await user.click(screen.getByRole('button', { name: /increase ticket quantity/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText('3 seats left')).toBeInTheDocument();

    resolveBackgroundGet(
      new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    await waitFor(() => {
      expect(screen.getByText('3 seats left')).toBeInTheDocument();
    });
    expect(screen.queryByText('5 seats left')).not.toBeInTheDocument();
  });

  it('resets quantity and image error state when transitioning between different event IDs', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const secondUpcomingEvent: EventDto = {
      ...sampleUpcomingEvent,
      id: 'evt-2',
      eventCode: 'DEMO-HS-2026',
      name: 'Honey Singh — Demo Concert',
      seatsAvailable: 12,
    };

    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ events: [sampleUpcomingEvent, secondUpcomingEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/events/evt-1']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route
                path="/events/:id"
                element={
                  <div>
                    <Link to="/events/evt-2">Next event</Link>
                    <EventDetailsPage />
                  </div>
                }
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /increase ticket quantity/i }));
    expect((screen.getByLabelText(/ticket quantity/i) as HTMLInputElement).value).toBe('2');

    const firstImg = screen.getByRole('img', { name: `${sampleUpcomingEvent.name} (concert)` });
    fireEvent.error(firstImg);
    expect(screen.getByRole('img', { name: `${sampleUpcomingEvent.name} (concert)` }).tagName).toBe(
      'DIV'
    );

    await user.click(screen.getByRole('link', { name: 'Next event' }));

    expect(await screen.findByRole('heading', { name: secondUpcomingEvent.name })).toBeInTheDocument();
    expect((screen.getByLabelText(/ticket quantity/i) as HTMLInputElement).value).toBe('1');
    expect(
      screen.getByRole('img', { name: `${secondUpcomingEvent.name} (concert)` }).tagName
    ).toBe('IMG');
  });

  it('associates ticket quantity input with hint and active alert via aria-describedby', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleUpcomingEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-1');
    expect(await screen.findByRole('heading', { name: sampleUpcomingEvent.name })).toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/ticket quantity/i);
    expect(qtyInput).toHaveAttribute('aria-describedby', 'ticket-quantity-hint');
    expect(qtyInput).toHaveAttribute('aria-invalid', 'false');
    expect(document.getElementById('ticket-quantity-hint')).toHaveTextContent(
      'Maximum 5 seats available'
    );

    await user.clear(qtyInput);
    await user.type(qtyInput, '0');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(qtyInput).toHaveAttribute('aria-invalid', 'true');
    expect(qtyInput).toHaveAttribute('aria-describedby', 'booking-error-alert');
    expect(document.getElementById('booking-error-alert')).toHaveAttribute('role', 'alert');
  });

  it('displays fictional demo showcase notice and readable category label for DEMO-* listings', async () => {
    signInTestUser();

    const demoComedyEvent: EventDto = {
      ...sampleUpcomingEvent,
      id: 'evt-cm-1',
      eventCode: 'DEMO-CM-2026A',
      name: 'Late Night Crowdwork Club — Demo Comedy Special',
      venue: 'The Habitat Studios, Khar, Mumbai',
      category: 'comedy',
      ticketPrice: 699,
      seatsAvailable: 9,
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [demoComedyEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventDetailsRoute('/events/evt-cm-1');

    expect(await screen.findByRole('heading', { name: demoComedyEvent.name })).toBeInTheDocument();
    expect(screen.getByText('Stand-up Comedy')).toBeInTheDocument();
    expect(screen.getByText(/fictional demo showcase/i)).toBeInTheDocument();
  });
});
