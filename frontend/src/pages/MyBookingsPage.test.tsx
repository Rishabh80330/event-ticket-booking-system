import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { loadAuthSession, saveAuthSession } from '../auth/authStorage';
import { ProtectedRoute } from '../auth/RouteGuards';
import type { BookingDto } from '../types/api';
import MyBookingsPage from './MyBookingsPage';

function createValidToken(userId = 'user-1', role: 'user' | 'admin' = 'user'): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: userId,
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

function signInTestUser(userId = 'user-1', role: 'user' | 'admin' = 'user') {
  saveAuthSession({
    token: createValidToken(userId, role),
    user: {
      id: userId,
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role,
    },
  });
}

function renderMyBookingsRoute() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/bookings']}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/events" element={<div>Events Dashboard Page</div>} />
            <Route path="/events/:id" element={<div>Event Details Page</div>} />
            <Route path="/bookings" element={<MyBookingsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const confirmedUpcomingBooking: BookingDto = {
  id: 'bkg-upcoming-1',
  user: 'user-1',
  event: 'evt-1',
  eventSnapshot: {
    eventCode: 'DEMO-KA-2026',
    name: 'Karan Aujla — Demo Concert',
    venue: 'Demo Arena, Delhi NCR',
    category: 'concert',
    dateTime: futureIso(10),
    ticketPrice: 1250,
  },
  tickets: 2,
  totalPrice: 2500,
  bookedAt: pastIso(1),
  status: 'confirmed',
  cancelledAt: null,
};

const alreadyCancelledBooking: BookingDto = {
  id: 'bkg-cancelled-2',
  user: 'user-1',
  event: 'evt-2',
  eventSnapshot: {
    eventCode: 'DEMO-HS-2026',
    name: 'Honey Singh — Demo Concert',
    venue: 'Mumbai Dome',
    category: 'concert',
    dateTime: futureIso(15),
    ticketPrice: 1500,
  },
  tickets: 1,
  totalPrice: 1500,
  bookedAt: pastIso(2),
  status: 'cancelled',
  cancelledAt: pastIso(1),
};

const startedConfirmedBooking: BookingDto = {
  id: 'bkg-started-3',
  user: 'user-1',
  event: 'evt-3',
  eventSnapshot: {
    eventCode: 'EVT-PAST-1',
    name: 'Classical Strings Recital',
    venue: 'Symphony Hall',
    category: 'theatre',
    dateTime: pastIso(2),
    ticketPrice: 800,
  },
  tickets: 3,
  totalPrice: 2400,
  bookedAt: pastIso(5),
  status: 'confirmed',
  cancelledAt: null,
};

describe('MyBookingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users to /login without fetching bookings', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows an accessible loading state while fetching bookings', async () => {
    signInTestUser();

    let resolveFetch!: (value: Response) => void;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);

    resolveFetch(
      new Response(JSON.stringify({ bookings: [confirmedUpcomingBooking] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    expect(await screen.findByText('Karan Aujla — Demo Concert')).toBeInTheDocument();
  });

  it('renders an empty state with navigation to upcoming events when the user has no bookings', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ bookings: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    expect(await screen.findByText(/no bookings yet|haven't booked/i)).toBeInTheDocument();
    const browseLink = screen.getByRole('link', { name: /browse events|explore events/i });
    expect(browseLink).toHaveAttribute('href', '/events');

    await user.click(browseLink);
    expect(await screen.findByText('Events Dashboard Page')).toBeInTheDocument();
  });

  it('displays recoverable error state on API load failure and retries cleanly', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Failed to load bookings.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedUpcomingBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load bookings.');
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('Karan Aujla — Demo Concert')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('clears session and redirects to /login on 401 unauthorized response', async () => {
    signInTestUser();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid or expired authentication token.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    expect(await screen.findByText('Login Page')).toBeInTheDocument();
    expect(loadAuthSession()).toBeNull();
  });

  it('displays only the authenticated user bookings with snapshot details, status, quantity, INR total, and booking date', async () => {
    signInTestUser('user-1');

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          bookings: [confirmedUpcomingBooking, alreadyCancelledBooking, startedConfirmedBooking],
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();

    // Verifies request hits user-scoped /api/bookings/me with Bearer token
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/bookings\/me$/);
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBe(`Bearer ${loadAuthSession()?.token}`);

    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(3);

    const firstCard = screen.getByText('Karan Aujla — Demo Concert').closest('article')!;
    expect(within(firstCard).getByText('DEMO-KA-2026')).toBeInTheDocument();
    expect(within(firstCard).getByText('Demo Arena, Delhi NCR')).toBeInTheDocument();
    expect(within(firstCard).getByText(/confirmed/i)).toBeInTheDocument();
    expect(within(firstCard).getByText(/2 tickets/i)).toBeInTheDocument();
    expect(within(firstCard).getByText(/₹\s*2,500\.00/)).toBeInTheDocument();
    expect(within(firstCard).getByText(/booked on/i)).toBeInTheDocument();
    expect(within(firstCard).getByRole('button', { name: /cancel booking/i })).toBeEnabled();

    const cancelledCard = screen.getByText('Honey Singh — Demo Concert').closest('article')!;
    expect(within(cancelledCard).getByText(/^cancelled$/i)).toBeInTheDocument();
    expect(within(cancelledCard).getByText(/1 ticket/i)).toBeInTheDocument();
    expect(within(cancelledCard).getByText(/₹\s*1,500\.00/)).toBeInTheDocument();
    expect(
      within(cancelledCard).queryByRole('button', { name: /cancel booking/i })
    ).not.toBeInTheDocument();

    const startedCard = screen.getByText('Classical Strings Recital').closest('article')!;
    expect(within(startedCard).getByText(/event started|cancellation closed/i)).toBeInTheDocument();
    const pastCancelBtn = within(startedCard).queryByRole('button', { name: /cancel booking/i });
    if (pastCancelBtn) {
      expect(pastCancelBtn).toBeDisabled();
    }
  });

  it('cancels an upcoming booking, disables duplicate clicks while pending, updates card status, and shows restored seat count', async () => {
    signInTestUser();
    const user = userEvent.setup();

    let resolveCancel!: (value: Response) => void;
    const cancelPromise = new Promise<Response>((resolve) => {
      resolveCancel = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedUpcomingBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockReturnValueOnce(cancelPromise);
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    const bookingCard = (await screen.findByText('Karan Aujla — Demo Concert')).closest(
      'article'
    )!;
    const cancelBtn = within(bookingCard).getByRole('button', { name: /cancel booking/i });

    await user.click(cancelBtn);
    expect(cancelBtn).toBeDisabled();

    // Synchronous second trigger while in flight must not send a duplicate request
    fireEvent.click(cancelBtn);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolveCancel(
      new Response(
        JSON.stringify({
          booking: {
            ...confirmedUpcomingBooking,
            status: 'cancelled',
            cancelledAt: new Date().toISOString(),
          },
          seatsAvailable: 45,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    expect(await screen.findByRole('status')).toHaveTextContent(/cancelled.*45 seats/i);
    expect(within(bookingCard).getByText(/^cancelled$/i)).toBeInTheDocument();
    expect(
      within(bookingCard).queryByRole('button', { name: /cancel booking/i })
    ).not.toBeInTheDocument();

    const [cancelUrl, cancelInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(cancelUrl).toMatch(/\/api\/bookings\/bkg-upcoming-1\/cancel$/);
    expect(cancelInit.method).toBe('POST');
  });

  it('handles 409 already-cancelled conflict by showing alert and syncing booking card to cancelled', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedUpcomingBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Booking is already cancelled.' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    const bookingCard = (await screen.findByText('Karan Aujla — Demo Concert')).closest(
      'article'
    )!;
    await user.click(within(bookingCard).getByRole('button', { name: /cancel booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Booking is already cancelled.');
    expect(within(bookingCard).getByText(/^cancelled$/i)).toBeInTheDocument();
    expect(
      within(bookingCard).queryByRole('button', { name: /cancel booking/i })
    ).not.toBeInTheDocument();
  });

  it('displays server 400 and 500 cancellation errors clearly while preserving booking cards', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedUpcomingBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: 'Cannot cancel a booking after the event has started.' }),
          {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Unexpected server error.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    const bookingCard = (await screen.findByText('Karan Aujla — Demo Concert')).closest(
      'article'
    )!;
    await user.click(within(bookingCard).getByRole('button', { name: /cancel booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot cancel a booking after the event has started.'
    );
    expect(screen.getByText('Karan Aujla — Demo Concert')).toBeInTheDocument();

    // Retryable 500 case when booking is still confirmed
    await user.click(within(bookingCard).getByRole('button', { name: /cancel booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unexpected server error.');
    expect(within(bookingCard).getByText(/confirmed/i)).toBeInTheDocument();
  });

  it('does not fabricate cancelledAt or seat counts on 409 conflicts and exposes event-specific cancel labels', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedUpcomingBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Booking is already cancelled.' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    const cancelButton = await screen.findByRole('button', {
      name: `Cancel booking for ${confirmedUpcomingBooking.eventSnapshot.name}`,
    });
    expect(cancelButton).toBeEnabled();

    await user.click(cancelButton);

    expect(await screen.findByRole('alert')).toHaveTextContent('Booking is already cancelled.');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText(/cancelled on/i)).not.toBeInTheDocument();
  });

  it('displays 403 forbidden ownership rejection from backend without altering confirmed booking state', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedUpcomingBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: 'You do not have permission to cancel this booking.' }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    const bookingCard = (await screen.findByText('Karan Aujla — Demo Concert')).closest(
      'article'
    )!;
    await user.click(within(bookingCard).getByRole('button', { name: /cancel booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to cancel this booking.'
    );
    expect(within(bookingCard).getByText(/^confirmed$/i)).toBeInTheDocument();
    expect(within(bookingCard).getByRole('button', { name: /cancel booking/i })).toBeEnabled();
  });

  it('navigates cleanly to event details via View event and handles unmount while requests are pending', async () => {
    signInTestUser();
    const user = userEvent.setup();

    let resolveCancel!: (value: Response) => void;
    const cancelPromise = new Promise<Response>((resolve) => {
      resolveCancel = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [confirmedUpcomingBooking] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockReturnValueOnce(cancelPromise);
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = renderMyBookingsRoute();
    const viewEventLink = await screen.findByRole('link', {
      name: `View event details for ${confirmedUpcomingBooking.eventSnapshot.name}`,
    });
    expect(viewEventLink).toHaveAttribute('href', `/events/${confirmedUpcomingBooking.event}`);

    await user.click(
      screen.getByRole('button', {
        name: `Cancel booking for ${confirmedUpcomingBooking.eventSnapshot.name}`,
      })
    );
    unmount();

    resolveCancel(
      new Response(
        JSON.stringify({
          booking: {
            ...confirmedUpcomingBooking,
            status: 'cancelled',
            cancelledAt: new Date().toISOString(),
          },
          seatsAvailable: 45,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('displays derived booking summary counts and event artwork thumbnail on each ticket card', async () => {
    signInTestUser();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          bookings: [confirmedUpcomingBooking, alreadyCancelledBooking],
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    const summaryRegion = await screen.findByRole('region', { name: /booking summary/i });
    expect(within(summaryRegion).getByText(/total reservations/i)).toBeInTheDocument();
    expect(within(summaryRegion).getByText('2')).toBeInTheDocument();
    expect(within(summaryRegion).getByText(/1 confirmed/i)).toBeInTheDocument();
    expect(within(summaryRegion).getByText(/1 cancelled/i)).toBeInTheDocument();

    const firstCard = screen.getByText('Karan Aujla — Demo Concert').closest('article')!;
    const thumb = within(firstCard).getByRole('img', {
      name: /Karan Aujla — Demo Concert/i,
    });
    expect(thumb.tagName).toBe('IMG');
  });

  it('displays uploaded eventSnapshot posterUrl on booking cards when present', async () => {
    signInTestUser();

    const bookingWithPoster: BookingDto = {
      ...confirmedUpcomingBooking,
      eventSnapshot: {
        ...confirmedUpcomingBooking.eventSnapshot,
        posterUrl: '/uploads/posters/booked-poster.png',
      },
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ bookings: [bookingWithPoster] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderMyBookingsRoute();

    const card = (await screen.findByText('Karan Aujla — Demo Concert')).closest('article')!;
    const thumb = within(card).getByRole('img', { name: /Karan Aujla — Demo Concert/i });
    expect(thumb).toHaveAttribute('src', 'http://localhost:5000/uploads/posters/booked-poster.png');
  });
});
