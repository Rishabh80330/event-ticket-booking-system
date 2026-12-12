import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { saveAuthSession } from '../auth/authStorage';
import { ProtectedRoute } from '../auth/RouteGuards';
import EventsPage from './EventsPage';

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

function renderEventsRoute(initialEntry = '/events') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:id" element={<div>Event Details Page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const sampleEvents = [
  {
    id: 'evt-1',
    eventCode: 'EVT-CONCERT-1',
    name: 'Autumn Symphony Night',
    venue: 'Grand Concert Hall',
    category: 'concert',
    dateTime: futureIso(5),
    ticketPrice: 85,
    seatsAvailable: 42,
    createdAt: futureIso(-1),
    updatedAt: futureIso(-1),
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-CONF-2',
    name: 'Cloud Architecture Summit',
    venue: 'Metro Convention Center',
    category: 'conference',
    dateTime: futureIso(12),
    ticketPrice: 199,
    seatsAvailable: 0,
    createdAt: futureIso(-1),
    updatedAt: futureIso(-1),
  },
  {
    id: 'evt-3',
    eventCode: 'EVT-SPORT-3',
    name: 'City Marathon Finals',
    venue: 'National Stadium',
    category: 'sports',
    dateTime: pastIso(1),
    ticketPrice: 30,
    seatsAvailable: 15,
    createdAt: futureIso(-10),
    updatedAt: futureIso(-10),
  },
];

describe('EventsPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('blocks unauthenticated users and redirects to /login', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute('/events');

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a loading state and renders upcoming events with all required API fields and disabled states', async () => {
    signInTestUser();

    let resolveFetch!: (value: Response) => void;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();

    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);

    resolveFetch(
      new Response(JSON.stringify({ events: sampleEvents }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();

    const concertCard = screen.getByText('Autumn Symphony Night').closest('article')!;
    expect(within(concertCard).getByText('EVT-CONCERT-1')).toBeInTheDocument();
    expect(within(concertCard).getByText(/Grand Concert Hall/)).toBeInTheDocument();
    expect(within(concertCard).getByText(/^concert$/i)).toBeInTheDocument();
    expect(within(concertCard).getByText(/85/)).toBeInTheDocument();
    expect(within(concertCard).getByText(/42 seats left/i)).toBeInTheDocument();
    expect(within(concertCard).getByRole('button', { name: /book/i })).toBeEnabled();

    const soldOutCard = screen.getByText('Cloud Architecture Summit').closest('article')!;
    expect(within(soldOutCard).getByText(/sold out/i)).toBeInTheDocument();
    expect(within(soldOutCard).getByRole('button', { name: /book/i })).toBeDisabled();

    const startedCard = screen.getByText('City Marathon Finals').closest('article')!;
    expect(within(startedCard).getByRole('button', { name: /book/i })).toBeDisabled();
  });

  it('shows an empty state when there are no upcoming events', async () => {
    signInTestUser();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it('shows a recoverable error state when loading events fails and retries cleanly', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Failed to load events.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load events.');
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('searches by combined filters with exact backend query params and handles no matches + filter clear', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0], sampleEvents[1]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0], sampleEvents[1]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();

    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();
    expect(screen.getByText('Cloud Architecture Summit')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Symphony');
    await user.type(screen.getByLabelText(/venue/i), 'Grand');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/start date/i), '2026-12-20');
    await user.type(screen.getByLabelText(/end date/i), '2026-12-30');
    await user.type(screen.getByLabelText(/min price/i), '50');
    await user.type(screen.getByLabelText(/max price/i), '120');

    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(screen.queryByText('Cloud Architecture Summit')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Autumn Symphony Night')).toBeInTheDocument();

    const [searchUrl] = fetchMock.mock.calls[1] as [string, RequestInit];
    const parsedSearch = new URL(searchUrl);
    expect(parsedSearch.pathname).toBe('/api/events/search');
    expect(parsedSearch.searchParams.get('name')).toBe('Symphony');
    expect(parsedSearch.searchParams.get('venue')).toBe('Grand');
    expect(parsedSearch.searchParams.get('category')).toBe('concert');
    expect(parsedSearch.searchParams.get('startDate')).toBe('2026-12-20T00:00:00.000Z');
    expect(parsedSearch.searchParams.get('endDate')).toBe('2026-12-30T23:59:59.999Z');
    expect(parsedSearch.searchParams.get('minPrice')).toBe('50');
    expect(parsedSearch.searchParams.get('maxPrice')).toBe('120');

    await user.clear(screen.getByLabelText(/event name/i));
    await user.type(screen.getByLabelText(/event name/i), 'Nonexistent');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(await screen.findByText(/no events match your filters/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    expect(await screen.findByText('Cloud Architecture Summit')).toBeInTheDocument();
    expect(screen.getByText('Autumn Symphony Night')).toBeInTheDocument();
    const [resetUrl] = fetchMock.mock.calls[3] as [string, RequestInit];
    expect(resetUrl).toMatch(/\/api\/events$/);
  });

  it('sends only non-empty filter parameters for single-criteria searches', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();
    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const [catUrl] = fetchMock.mock.calls[1] as [string, RequestInit];
    const parsedCat = new URL(catUrl);
    expect(parsedCat.pathname).toBe('/api/events/search');
    expect(parsedCat.searchParams.get('category')).toBe('concert');
    expect(parsedCat.searchParams.has('name')).toBe(false);
    expect(parsedCat.searchParams.has('venue')).toBe(false);
    expect(parsedCat.searchParams.has('startDate')).toBe(false);
    expect(parsedCat.searchParams.has('endDate')).toBe(false);
    expect(parsedCat.searchParams.has('minPrice')).toBe(false);
    expect(parsedCat.searchParams.has('maxPrice')).toBe(false);
  });

  it('rejects invalid date range, negative price, and minPrice > maxPrice before calling search API', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();
    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText(/start date/i), '2026-12-30');
    await user.type(screen.getByLabelText(/end date/i), '2026-12-20');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/start date must not be after end date/i);
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.clear(screen.getByLabelText(/start date/i));
    await user.clear(screen.getByLabelText(/end date/i));
    await user.type(screen.getByLabelText(/min price/i), '-10');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/non-negative/i);
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.clear(screen.getByLabelText(/min price/i));
    await user.type(screen.getByLabelText(/min price/i), '200');
    await user.type(screen.getByLabelText(/max price/i), '50');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/must not exceed maximum price/i);
    expect(screen.queryByRole('button', { name: /try again/i })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ignores older delayed API responses when newer search or clear requests finish first', async () => {
    signInTestUser();
    const user = userEvent.setup();

    let resolveFirstSearch!: (value: Response) => void;
    const firstSearchPromise = new Promise<Response>((resolve) => {
      resolveFirstSearch = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0], sampleEvents[1]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockReturnValueOnce(firstSearchPromise)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[1]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();
    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Symphony');
    await user.click(screen.getByRole('button', { name: /search/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);

    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    expect(await screen.findByText('Cloud Architecture Summit')).toBeInTheDocument();
    expect(screen.queryByText('Autumn Symphony Night')).not.toBeInTheDocument();

    resolveFirstSearch(
      new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Cloud Architecture Summit')).toBeInTheDocument();
    expect(screen.queryByText('Autumn Symphony Night')).not.toBeInTheDocument();
  });

  it('disables Clear filters when already clear and avoids redundant requests for unsubmitted inputs', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();
    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const clearBtn = screen.getByRole('button', { name: /clear filters/i });
    expect(clearBtn).toBeDisabled();

    await user.type(screen.getByLabelText(/event name/i), 'Draft');
    expect(clearBtn).toBeEnabled();

    await user.click(clearBtn);
    expect(screen.getByLabelText(/event name/i)).toHaveValue('');
    expect(clearBtn).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('renders singular "1 seat left" wording when exactly one seat remains', async () => {
    signInTestUser();
    const singleSeatEvent = {
      ...sampleEvents[0],
      id: 'evt-single',
      eventCode: 'EVT-SINGLE',
      name: 'Intimate Chamber Recital',
      seatsAvailable: 1,
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [singleSeatEvent] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute();

    expect(await screen.findByText('Intimate Chamber Recital')).toBeInTheDocument();
    expect(screen.getByText('1 seat left')).toBeInTheDocument();
  });

  it('initializes filters and executes GET /api/events/search from URL query parameters', async () => {
    signInTestUser();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute('/events?category=concert&venue=Grand');

    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();
    expect((screen.getByLabelText(/category/i) as HTMLSelectElement).value).toBe('concert');
    expect((screen.getByLabelText(/venue/i) as HTMLInputElement).value).toBe('Grand');

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsedUrl = new URL(url);
    expect(parsedUrl.pathname).toBe('/api/events/search');
    expect(parsedUrl.searchParams.get('category')).toBe('concert');
    expect(parsedUrl.searchParams.get('venue')).toBe('Grand');
  });

  it('updates URL query string on search and clears URL query when clearing filters without duplicate calls', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[1]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0], sampleEvents[1]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute('/events?category=concert');
    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.selectOptions(screen.getByLabelText(/category/i), 'conference');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(await screen.findByText('Cloud Architecture Summit')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [secondUrl] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(new URL(secondUrl).searchParams.get('category')).toBe('conference');

    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    expect(await screen.findByText('Autumn Symphony Night')).toBeInTheDocument();
    expect((screen.getByLabelText(/category/i) as HTMLSelectElement).value).toBe('');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [thirdUrl] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(thirdUrl).toMatch(/\/api\/events$/);
  });

  it('renders interactive quick category filter pills synced with URL params and shows real result counts', async () => {
    signInTestUser();
    const user = userEvent.setup();

    const comedyEvent = {
      id: 'evt-cm-1',
      eventCode: 'DEMO-CM-2026A',
      name: 'Late Night Crowdwork Club — Demo Comedy Special',
      venue: 'The Habitat Studios, Khar, Mumbai',
      category: 'comedy',
      dateTime: futureIso(9),
      ticketPrice: 699,
      seatsAvailable: 9,
      createdAt: futureIso(-1),
      updatedAt: futureIso(-1),
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0], comedyEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [comedyEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEventsRoute('/events');
    expect(await screen.findByText(/showing 2 upcoming events/i)).toBeInTheDocument();

    const quickNav = screen.getByRole('navigation', { name: /quick category filters/i });
    const comedyPill = within(quickNav).getByRole('button', { name: /stand-up comedy/i });
    await user.click(comedyPill);

    expect(await screen.findByText(/showing 1 upcoming event/i)).toBeInTheDocument();
    expect(screen.getByText('Late Night Crowdwork Club — Demo Comedy Special')).toBeInTheDocument();
    const [filteredUrl] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(new URL(filteredUrl).searchParams.get('category')).toBe('comedy');
  });
});
