import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { loadAuthSession, saveAuthSession } from '../auth/authStorage';
import { ProtectedRoute } from '../auth/RouteGuards';
import type { EventDto } from '../types/api';
import HomePage from './HomePage';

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

function LocationProbe({ label }: { label: string }) {
  const location = useLocation();
  return (
    <div>
      <span>{label}</span>
      <span data-testid="route-location">
        {location.pathname}
        {location.search}
      </span>
    </div>
  );
}

function renderHomeRoute(initialEntry = '/') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<LocationProbe label="Events Catalog Page" />} />
            <Route path="/events/:id" element={<LocationProbe label="Event Details Page" />} />
            <Route path="/bookings" element={<div>My Bookings Page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const sampleEvents: EventDto[] = [
  {
    id: 'evt-soldout-earliest',
    eventCode: 'EVT-SOLD-0',
    name: 'Sold Out Opening Gala',
    venue: 'Royal Opera House, Mumbai',
    category: 'theatre',
    dateTime: futureIso(2),
    ticketPrice: 2200,
    seatsAvailable: 0,
    createdAt: pastIso(5),
    updatedAt: pastIso(1),
  },
  {
    id: 'evt-later-concert',
    eventCode: 'EVT-CON-30',
    name: 'Symphony Twilight Evening',
    venue: 'Indiranagar Hall, Bengaluru',
    category: 'concert',
    dateTime: futureIso(20),
    ticketPrice: 1499,
    seatsAvailable: 8,
    createdAt: pastIso(4),
    updatedAt: pastIso(1),
  },
  {
    id: 'evt-hero-demo',
    eventCode: 'DEMO-KA-2026',
    name: 'Karan Aujla — Demo Concert',
    venue: 'Demo Arena, Delhi NCR',
    category: 'concert',
    dateTime: futureIso(5),
    ticketPrice: 1250,
    seatsAvailable: 14,
    createdAt: pastIso(3),
    updatedAt: pastIso(1),
  },
  {
    id: 'evt-conf-abundant',
    eventCode: 'EVT-CONF-1',
    name: 'Product Craft Summit',
    venue: 'BKC Convention Center, Mumbai',
    category: 'conference',
    dateTime: futureIso(12),
    ticketPrice: 999,
    seatsAvailable: 95,
    createdAt: pastIso(2),
    updatedAt: pastIso(1),
  },
  {
    id: 'evt-sports-fast',
    eventCode: 'EVT-SPT-4',
    name: 'Premier Badminton Cup',
    venue: 'Koramangala Indoor Stadium, Bengaluru',
    category: 'sports',
    dateTime: futureIso(16),
    ticketPrice: 650,
    seatsAvailable: 4,
    createdAt: pastIso(2),
    updatedAt: pastIso(1),
  },
];

describe('HomePage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors on / to /login without calling fetch', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderHomeRoute('/');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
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

    renderHomeRoute('/');

    expect(await screen.findByText('Login Page')).toBeInTheDocument();
    expect(loadAuthSession()).toBeNull();
  });

  it('shows loading state and renders empty showcase cleanly with categories and Explore Events CTA', async () => {
    signInTestUser();
    const user = userEvent.setup();

    let resolveFetch!: (value: Response) => void;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderHomeRoute('/');

    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);

    resolveFetch(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();

    const categoryRegion = screen.getByRole('region', { name: /browse by category/i });
    expect(within(categoryRegion).getByRole('link', { name: /concerts/i })).toBeInTheDocument();
    expect(within(categoryRegion).getByRole('link', { name: /theatre/i })).toBeInTheDocument();
    expect(within(categoryRegion).getByRole('link', { name: /sports/i })).toBeInTheDocument();
    expect(within(categoryRegion).getByRole('link', { name: /conferences/i })).toBeInTheDocument();

    const exploreLinks = screen.getAllByRole('link', { name: /explore events/i });
    expect(exploreLinks.length).toBeGreaterThan(0);
    await user.click(exploreLinks[0]);
    expect(await screen.findByTestId('route-location')).toHaveTextContent('/events');
  });

  it('displays recoverable error state when GET /api/events fails and retries cleanly', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Unable to load events right now.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[2]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderHomeRoute('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load events right now.');
    await user.click(screen.getByRole('button', { name: /try again/i }));

    const heroRegion = await screen.findByRole('region', { name: /featured spotlight/i });
    expect(within(heroRegion).getByText('Karan Aujla — Demo Concert')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('selects earliest bookable event for editorial hero spotlight with demo badge and Explore CTA', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: sampleEvents }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderHomeRoute('/');

    const heroRegion = await screen.findByRole('region', { name: /featured spotlight/i });

    // Selects earliest bookable event (evt-hero-demo in 5 days) rather than sold-out gala (in 2 days)
    expect(within(heroRegion).getByText('Karan Aujla — Demo Concert')).toBeInTheDocument();
    expect(within(heroRegion).getByText(/Demo Arena, Delhi NCR/)).toBeInTheDocument();
    expect(within(heroRegion).getByText(/₹\s*1,250\.00/)).toBeInTheDocument();
    expect(within(heroRegion).getByText(/fictional demo showcase/i)).toBeInTheDocument();

    const exploreCta = within(heroRegion).getByRole('link', { name: /explore events/i });
    expect(exploreCta).toHaveAttribute('href', '/events');

    const bookHeroCta = within(heroRegion).getByRole('link', { name: /book tickets/i });
    expect(bookHeroCta).toHaveAttribute('href', `/events/${sampleEvents[2].id}`);

    await user.click(bookHeroCta);
    expect(await screen.findByTestId('route-location')).toHaveTextContent(
      `/events/${sampleEvents[2].id}`
    );
  });

  it('renders category tiles with live counts from API data and navigates to filtered /events routes', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: sampleEvents }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderHomeRoute('/');

    const categoryRegion = await screen.findByRole('region', { name: /browse by category/i });

    const concertsLink = within(categoryRegion).getByRole('link', { name: /concerts/i });
    const theatreLink = within(categoryRegion).getByRole('link', { name: /theatre/i });
    const sportsLink = within(categoryRegion).getByRole('link', { name: /sports/i });
    const confLink = within(categoryRegion).getByRole('link', { name: /conferences/i });

    expect(concertsLink).toHaveAttribute('href', '/events?category=concert');
    expect(theatreLink).toHaveAttribute('href', '/events?category=theatre');
    expect(sportsLink).toHaveAttribute('href', '/events?category=sports');
    expect(confLink).toHaveAttribute('href', '/events?category=conference');

    expect(within(concertsLink).getByText(/2 events/i)).toBeInTheDocument();
    expect(within(theatreLink).getByText(/1 event$/i)).toBeInTheDocument();
    expect(within(sportsLink).getByText(/1 event$/i)).toBeInTheDocument();
    expect(within(confLink).getByText(/1 event$/i)).toBeInTheDocument();

    await user.click(concertsLink);
    expect(await screen.findByTestId('route-location')).toHaveTextContent('/events?category=concert');
  });

  it('renders Filling Fast derived from real seat availability and chronological Upcoming Events shelf', async () => {
    signInTestUser();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: sampleEvents }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderHomeRoute('/');

    const fillingFastRegion = await screen.findByRole('region', { name: /filling fast/i });
    const fastHeadings = within(fillingFastRegion)
      .getAllByRole('heading', { level: 3 })
      .map((el) => el.textContent);

    // Ordered lowest positive seat count first (4 -> 8 -> 14); excludes sold-out (0) and abundant (95)
    expect(fastHeadings).toEqual([
      'Premier Badminton Cup',
      'Symphony Twilight Evening',
      'Karan Aujla — Demo Concert',
    ]);
    expect(within(fillingFastRegion).queryByText('Sold Out Opening Gala')).not.toBeInTheDocument();
    expect(within(fillingFastRegion).queryByText('Product Craft Summit')).not.toBeInTheDocument();

    const featuredRegion = screen.getByRole('region', { name: /featured events/i });
    expect(within(featuredRegion).getAllByRole('article').length).toBeGreaterThan(0);

    const upcomingRegion = screen.getByRole('region', { name: /^upcoming events$/i });
    const upcomingTitles = within(upcomingRegion)
      .getAllByRole('heading', { level: 3 })
      .map((el) => el.textContent);

    // Ordered strictly chronologically by dateTime (2d -> 5d -> 12d -> 16d -> 20d)
    expect(upcomingTitles).toEqual([
      'Sold Out Opening Gala',
      'Karan Aujla — Demo Concert',
      'Product Craft Summit',
      'Premier Badminton Cup',
      'Symphony Twilight Evening',
    ]);

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('uses View event details CTA when fallback hero event is sold out and unmounts cleanly on pending load', async () => {
    signInTestUser();

    const soldOutOnly = sampleEvents[0];
    let resolveDelayed!: (value: Response) => void;
    const delayedPromise = new Promise<Response>((resolve) => {
      resolveDelayed = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [soldOutOnly] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockReturnValueOnce(delayedPromise);
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = renderHomeRoute('/');

    const heroRegion = await screen.findByRole('region', { name: /featured spotlight/i });
    expect(within(heroRegion).getByText(soldOutOnly.name)).toBeInTheDocument();
    expect(
      within(heroRegion).getByRole('link', { name: /view event details/i })
    ).toHaveAttribute('href', `/events/${soldOutOnly.id}`);
    expect(
      within(heroRegion).queryByRole('link', { name: /book tickets/i })
    ).not.toBeInTheDocument();
    unmount();

    const secondRender = renderHomeRoute('/');
    secondRender.unmount();
    resolveDelayed(
      new Response(JSON.stringify({ events: [soldOutOnly] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    await Promise.resolve();
  });

  it('renders dedicated Now Showing movies (portrait), Stand-up Comedy, Concerts, and Theatre/Sports/Conferences sections cleanly', async () => {
    signInTestUser();

    const richEvents: EventDto[] = [
      {
        id: 'mv-1',
        eventCode: 'DEMO-MV-2026A',
        name: 'Monsoon Meridian (IMAX) — Demo Screening',
        venue: 'PVR ICON, Phoenix Palladium, Mumbai',
        category: 'movies',
        dateTime: futureIso(4),
        ticketPrice: 450,
        seatsAvailable: 12,
        createdAt: pastIso(2),
        updatedAt: pastIso(1),
      },
      {
        id: 'cm-1',
        eventCode: 'DEMO-CM-2026A',
        name: 'Late Night Crowdwork Club — Demo Comedy Special',
        venue: 'The Habitat Studios, Khar, Mumbai',
        category: 'comedy',
        dateTime: futureIso(6),
        ticketPrice: 699,
        seatsAvailable: 9,
        createdAt: pastIso(2),
        updatedAt: pastIso(1),
      },
      ...sampleEvents,
    ];

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: richEvents }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderHomeRoute('/');

    const heroRegion = await screen.findByRole('region', { name: /featured spotlight/i });
    expect(heroRegion.className).not.toMatch(/bg-slate-900/);
    expect(heroRegion.className).toMatch(/bg-\[#F7F6FC\]/);

    const categoryRegion = screen.getByRole('region', { name: /browse by category/i });
    expect(within(categoryRegion).getByRole('link', { name: /movies/i })).toHaveAttribute(
      'href',
      '/events?category=movies'
    );
    expect(within(categoryRegion).getByRole('link', { name: /stand-up comedy/i })).toHaveAttribute(
      'href',
      '/events?category=comedy'
    );

    const moviesRegion = screen.getByRole('region', { name: /now showing/i });
    expect(within(moviesRegion).getByText('Monsoon Meridian (IMAX) — Demo Screening')).toBeInTheDocument();
    expect(moviesRegion.querySelector('.aspect-\\[2\\/3\\]')).not.toBeNull();
    expect(within(moviesRegion).getByRole('link', { name: /view all/i })).toHaveAttribute(
      'href',
      '/events?category=movies'
    );

    const comedyRegion = screen.getByRole('region', { name: /stand-up comedy/i });
    expect(within(comedyRegion).getByText('Late Night Crowdwork Club — Demo Comedy Special')).toBeInTheDocument();
    expect(within(comedyRegion).getByRole('link', { name: /view all/i })).toHaveAttribute(
      'href',
      '/events?category=comedy'
    );

    const concertsRegion = screen.getByRole('region', { name: /concerts & live music|live concerts/i });
    expect(within(concertsRegion).getByText('Karan Aujla — Demo Concert')).toBeInTheDocument();
    expect(within(concertsRegion).getByRole('link', { name: /view all/i })).toHaveAttribute(
      'href',
      '/events?category=concert'
    );

    expect(screen.getByRole('region', { name: /^theatre/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /^sports/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /^conferences/i })).toBeInTheDocument();
  });

  it('shows honest 0-event discovery links for Theatre, Sports, and Conferences when only movies, comedy, and concerts exist', async () => {
    signInTestUser();

    const nineShowcaseEvents: EventDto[] = [
      {
        id: 'mv-1',
        eventCode: 'DEMO-MV-2026A',
        name: 'Monsoon Meridian (IMAX) — Demo Screening',
        venue: 'PVR ICON, Mumbai',
        category: 'movies',
        dateTime: futureIso(7),
        ticketPrice: 450,
        seatsAvailable: 12,
        createdAt: pastIso(1),
        updatedAt: pastIso(1),
      },
      {
        id: 'cm-1',
        eventCode: 'DEMO-CM-2026A',
        name: 'Late Night Crowdwork Club — Demo Comedy Special',
        venue: 'The Habitat Studios, Mumbai',
        category: 'comedy',
        dateTime: futureIso(9),
        ticketPrice: 699,
        seatsAvailable: 9,
        createdAt: pastIso(1),
        updatedAt: pastIso(1),
      },
      sampleEvents[2],
    ];

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: nineShowcaseEvents }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderHomeRoute('/');

    const theatreSection = await screen.findByRole('region', { name: /^theatre/i });
    const sportsSection = screen.getByRole('region', { name: /^sports/i });
    const confSection = screen.getByRole('region', { name: /^conferences/i });

    expect(within(theatreSection).getByText(/no upcoming.*scheduled|0 upcoming/i)).toBeInTheDocument();
    expect(within(sportsSection).getByText(/no upcoming.*scheduled|0 upcoming/i)).toBeInTheDocument();
    expect(within(confSection).getByText(/no upcoming.*scheduled|0 upcoming/i)).toBeInTheDocument();
  });
});
