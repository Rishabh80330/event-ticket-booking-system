import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { loadAuthSession, saveAuthSession } from '../auth/authStorage';
import { AdminRoute, ProtectedRoute } from '../auth/RouteGuards';
import type { EventDto } from '../types/api';
import AdminDashboardPage from './AdminDashboardPage';

function createValidToken(role: 'user' | 'admin' = 'admin'): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: role === 'admin' ? 'admin-1' : 'user-1',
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

function signInAs(role: 'user' | 'admin') {
  saveAuthSession({
    token: createValidToken(role),
    user: {
      id: role === 'admin' ? 'admin-1' : 'user-1',
      name: role === 'admin' ? 'Admin Taylor' : 'Alice Johnson',
      email: `${role}@example.com`,
      role,
    },
  });
}

function renderAdminRoute() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/events" element={<div>Events Dashboard Page</div>} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const existingEvents: EventDto[] = [
  {
    id: 'evt-1',
    eventCode: 'DEMO-KA-2026',
    name: 'Karan Aujla — Demo Concert',
    venue: 'Demo Arena, Delhi NCR',
    category: 'concert',
    dateTime: futureIso(10),
    ticketPrice: 1250,
    seatsAvailable: 120,
    createdAt: pastIso(2),
    updatedAt: pastIso(1),
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-TECH-2027',
    name: 'Fullstack Engineering Summit',
    venue: 'Bengaluru Convention Hall',
    category: 'conference',
    dateTime: futureIso(25),
    ticketPrice: 999,
    seatsAvailable: 40,
    createdAt: pastIso(2),
    updatedAt: pastIso(1),
  },
];

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors to /login and regular users to /events without calling fetch', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = renderAdminRoute();
    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();

    signInAs('user');
    renderAdminRoute();
    expect(screen.getByText('Events Dashboard Page')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows loading state, empty state, and recoverable error + retry for admin users', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    let resolveInitial!: (value: Response) => void;
    const initialPromise = new Promise<Response>((resolve) => {
      resolveInitial = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(initialPromise)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Failed to load events.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: existingEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();

    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');

    resolveInitial(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create event/i })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /refresh events/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load events.');

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Karan Aujla — Demo Concert')).toBeInTheDocument();
    expect(screen.getByText(/₹\s*1,250\.00/)).toBeInTheDocument();
  });

  it('clears session and redirects to /login on 401 responses', async () => {
    signInAs('admin');

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid or expired authentication token.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();

    expect(await screen.findByText('Login Page')).toBeInTheDocument();
    expect(loadAuthSession()).toBeNull();
  });

  it('validates and creates a new event, handles 409 conflicts, and adds returned event to the list', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const createdEvent: EventDto = {
      id: 'evt-created-9',
      eventCode: 'INDIE-2027',
      name: 'Indie Soundwave Night',
      venue: 'Phoenix Marketcity, Pune',
      category: 'concert',
      dateTime: '2027-08-14T19:00:00.000Z',
      ticketPrice: 1850,
      seatsAvailable: 150,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [existingEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'An event with this event code already exists.' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: createdEvent }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();
    expect(await screen.findByText('Karan Aujla — Demo Concert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create event/i }));

    // Client-side validation blocks empty submit before API call
    await user.click(screen.getByRole('button', { name: /save event|publish event/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/event code/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.type(screen.getByLabelText(/event code/i), 'INDIE-2027');
    await user.type(screen.getByLabelText(/event name/i), 'Indie Soundwave Night');
    await user.type(screen.getByLabelText(/venue/i), 'Phoenix Marketcity, Pune');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/date & time/i), '2020-01-01T10:00');
    await user.type(screen.getByLabelText(/ticket price/i), '1850');
    await user.type(screen.getByLabelText(/seats available/i), '150');

    // Past date rejected client-side
    await user.click(screen.getByRole('button', { name: /save event|publish event/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/future/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Fix date to future and test 409 duplicate event code conflict
    const dateInput = screen.getByLabelText(/date & time/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2027-08-14T19:00');
    await user.click(screen.getByRole('button', { name: /save event|publish event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An event with this event code already exists.'
    );
    expect((screen.getByLabelText(/event name/i) as HTMLInputElement).value).toBe(
      'Indie Soundwave Night'
    );

    // Retry and succeed -> newly created event appears using API response
    await user.click(screen.getByRole('button', { name: /save event|publish event/i }));

    expect(await screen.findByText('Indie Soundwave Night')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/created/i);
    expect(screen.getByText(/₹\s*1,850\.00/)).toBeInTheDocument();

    const [, createInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(createInit.method).toBe('POST');
    const submittedBody = JSON.parse(String(createInit.body)) as Record<string, unknown>;
    expect(submittedBody.eventCode).toBe('INDIE-2027');
    expect(submittedBody.ticketPrice).toBe(1850);
    expect(submittedBody.seatsAvailable).toBe(150);
  });

  it('pre-populates edit form, validates changes, updates event in place, and handles errors', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const updatedEvent: EventDto = {
      ...existingEvents[0],
      name: 'Karan Aujla — Grand Finale',
      ticketPrice: 2100,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [existingEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Event not found.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: updatedEvent }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();
    const card = (await screen.findByText('Karan Aujla — Demo Concert')).closest('article')!;

    await user.click(within(card).getByRole('button', { name: /edit/i }));

    expect((screen.getByLabelText(/event code/i) as HTMLInputElement).value).toBe('DEMO-KA-2026');
    expect((screen.getByLabelText(/event name/i) as HTMLInputElement).value).toBe(
      'Karan Aujla — Demo Concert'
    );

    // Reject negative price client-side
    const priceInput = screen.getByLabelText(/ticket price/i);
    await user.clear(priceInput);
    await user.type(priceInput, '-50');
    await user.click(screen.getByRole('button', { name: /update event/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/non-negative/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.clear(priceInput);
    await user.type(priceInput, '2100');
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Karan Aujla — Grand Finale');

    // First attempt returns 404 error
    await user.click(screen.getByRole('button', { name: /update event/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found.');

    // Second attempt succeeds with 200 and updates list
    await user.click(screen.getByRole('button', { name: /update event/i }));

    expect(await screen.findByText('Karan Aujla — Grand Finale')).toBeInTheDocument();
    expect(screen.getByText(/₹\s*2,100\.00/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/updated/i);
  });

  it('requires delete confirmation, removes event on success, and keeps event on 409 conflict', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: existingEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: 'Cannot delete an event with confirmed upcoming bookings.' }),
          {
            status: 409,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Event deleted successfully.' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();
    const firstCard = (await screen.findByText('Karan Aujla — Demo Concert')).closest('article')!;
    const secondCard = screen.getByText('Fullstack Engineering Summit').closest('article')!;

    // Clicking Delete prompts confirmation and cancelling skips API
    await user.click(within(firstCard).getByRole('button', { name: /delete/i }));
    await user.click(within(firstCard).getByRole('button', { name: /cancel/i }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Confirmed delete hitting 409 retains the event and displays alert
    await user.click(within(firstCard).getByRole('button', { name: /delete/i }));
    await user.click(within(firstCard).getByRole('button', { name: /confirm delete/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot delete an event with confirmed upcoming bookings.'
    );
    expect(screen.getByText('Karan Aujla — Demo Concert')).toBeInTheDocument();

    // Confirmed delete succeeding removes event from UI list
    await user.click(within(secondCard).getByRole('button', { name: /delete/i }));
    await user.click(within(secondCard).getByRole('button', { name: /confirm delete/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/deleted/i);
    expect(screen.queryByText('Fullstack Engineering Summit')).not.toBeInTheDocument();
  });

  it('validates add-seats quantity, updates seatsAvailable from API response, and surfaces API errors', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const updatedSeatsEvent: EventDto = {
      ...existingEvents[0],
      seatsAvailable: 145,
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [existingEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Event not found.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: updatedSeatsEvent }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();
    const card = (await screen.findByText('Karan Aujla — Demo Concert')).closest('article')!;
    const seatsInput = within(card).getByLabelText(/seats to add/i) as HTMLInputElement;
    const addSeatsBtn = within(card).getByRole('button', { name: /add seats/i });

    // Reject zero / invalid quantity before calling API
    await user.type(seatsInput, '0');
    await user.click(addSeatsBtn);
    expect(screen.getByRole('alert')).toHaveTextContent(/positive whole integer|at least 1/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.clear(seatsInput);
    await user.type(seatsInput, '25');

    // First attempt returns 404 error without changing displayed count
    await user.click(addSeatsBtn);
    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found.');
    expect(within(card).getByText(/120 seats left/i)).toBeInTheDocument();

    // Second attempt returns 200 and updates displayed seatsAvailable
    await user.click(addSeatsBtn);
    expect(await within(card).findByText(/145 seats left/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/25 seats added|145/i);
    expect(seatsInput.value).toBe('');
  });

  it('rejects non-integer seats with aria-invalid/aria-describedby and rejects decimal add-seats inputs', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [existingEvents[0]] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();
    const card = (await screen.findByText('Karan Aujla — Demo Concert')).closest('article')!;

    // Reject decimal in card's Add seats form before calling API
    const cardSeatsInput = within(card).getByLabelText(/seats to add/i);
    await user.type(cardSeatsInput, '1.5');
    await user.click(within(card).getByRole('button', { name: /add seats/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/positive whole integer/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Open Create form and verify aria-invalid / aria-describedby for decimal seatsAvailable
    await user.click(screen.getByRole('button', { name: /create event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'EVT-DEC-1');
    await user.type(screen.getByLabelText(/event name/i), 'Decimal Check Event');
    await user.type(screen.getByLabelText(/venue/i), 'Main Hall');
    await user.type(screen.getByLabelText(/date & time/i), '2027-08-14T19:00');
    await user.type(screen.getByLabelText(/ticket price/i), '500');

    const seatsAvailableInput = screen.getByLabelText(/seats available/i);
    await user.type(seatsAvailableInput, '12.5');
    await user.click(screen.getByRole('button', { name: /publish event/i }));

    expect(seatsAvailableInput).toHaveAttribute('aria-invalid', 'true');
    expect(seatsAvailableInput).toHaveAttribute('aria-describedby', 'admin-event-form-error');
    expect(document.getElementById('admin-event-form-error')).toHaveTextContent(
      /non-negative whole integer/i
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('re-sorts events chronologically after edit and collapses delete confirmation after a 409 error', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const movedLaterEvent: EventDto = {
      ...existingEvents[0],
      dateTime: futureIso(60),
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: existingEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: 'Cannot delete an event with confirmed upcoming bookings.' }),
          {
            status: 409,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: movedLaterEvent }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();
    const firstCard = (await screen.findByText('Karan Aujla — Demo Concert')).closest('article')!;

    // Trigger 409 on delete confirmation and verify card reverts cleanly from prompt back to Delete button
    await user.click(within(firstCard).getByRole('button', { name: /delete/i }));
    await user.click(within(firstCard).getByRole('button', { name: /confirm delete/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cannot delete an event with confirmed upcoming bookings.'
    );
    expect(within(firstCard).queryByRole('button', { name: /confirm delete/i })).not.toBeInTheDocument();
    expect(within(firstCard).getByRole('button', { name: /delete/i })).toBeEnabled();

    // Move first event later than second event and confirm UI re-sorts chronologically
    await user.click(within(firstCard).getByRole('button', { name: /edit/i }));
    const dateInput = screen.getByLabelText(/date & time/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2028-02-20T20:00');
    await user.click(screen.getByRole('button', { name: /update event/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/updated/i);
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Fullstack Engineering Summit', 'Karan Aujla — Demo Concert']);
  });

  it('prevents duplicate mutation submissions on rapid synchronous triggers and surfaces 403 errors', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    let resolveAddSeats!: (value: Response) => void;
    const addSeatsPromise = new Promise<Response>((resolve) => {
      resolveAddSeats = resolve;
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [existingEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockReturnValueOnce(addSeatsPromise)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Forbidden: admin role required.' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();
    const card = (await screen.findByText('Karan Aujla — Demo Concert')).closest('article')!;
    const seatsInput = within(card).getByLabelText(/seats to add/i);
    await user.type(seatsInput, '10');

    const seatsForm = seatsInput.closest('form')!;
    fireEvent.submit(seatsForm);
    fireEvent.submit(seatsForm);

    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolveAddSeats(
      new Response(
        JSON.stringify({ event: { ...existingEvents[0], seatsAvailable: 130 } }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    expect(await within(card).findByText(/130 seats left/i)).toBeInTheDocument();

    // Backend 403 rejection leaves event intact and displays alert
    await user.type(seatsInput, '5');
    await user.click(within(card).getByRole('button', { name: /add seats/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden: admin role required.');
    expect(within(card).getByText(/130 seats left/i)).toBeInTheDocument();
  });

  it('displays derived catalog KPI metrics, event artwork thumbnails, and supports creating movie or comedy events', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const movieEvent: EventDto = {
      id: 'evt-mv-new',
      eventCode: 'DEMO-MV-2026A',
      name: 'Monsoon Meridian (IMAX) — Demo Screening',
      venue: 'PVR ICON, Mumbai',
      category: 'movies',
      dateTime: futureIso(14),
      ticketPrice: 450,
      seatsAvailable: 50,
      createdAt: pastIso(1),
      updatedAt: pastIso(1),
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: existingEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: movieEvent }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAdminRoute();

    const kpiRegion = await screen.findByRole('region', { name: /catalog overview/i });
    expect(within(kpiRegion).getByText(/upcoming events/i)).toBeInTheDocument();
    expect(within(kpiRegion).getByText(/open seats/i)).toBeInTheDocument();
    expect(within(kpiRegion).getByText('160')).toBeInTheDocument();

    const firstCard = screen.getByText('Karan Aujla — Demo Concert').closest('article')!;
    expect(
      within(firstCard).getByRole('img', { name: /Karan Aujla — Demo Concert/i }).tagName
    ).toBe('IMG');

    await user.click(screen.getByRole('button', { name: /create event/i }));
    const categorySelect = screen.getByLabelText(/category/i) as HTMLSelectElement;
    expect(
      Array.from(categorySelect.options).map((option) => option.value)
    ).toEqual(['movies', 'comedy', 'concert', 'theatre', 'sports', 'conference']);

    await user.type(screen.getByLabelText(/event code/i), 'DEMO-MV-2026A');
    await user.type(screen.getByLabelText(/event name/i), movieEvent.name);
    await user.type(screen.getByLabelText(/venue/i), movieEvent.venue);
    await user.selectOptions(categorySelect, 'movies');
    await user.type(screen.getByLabelText(/date & time/i), '2027-06-15T19:00');
    await user.type(screen.getByLabelText(/ticket price/i), '450');
    await user.type(screen.getByLabelText(/seats available/i), '50');
    await user.click(screen.getByRole('button', { name: /publish event/i }));

    expect(await within(kpiRegion).findByText('210')).toBeInTheDocument();
  });

  it('validates poster file type/size, supports drag-and-drop & browse upload with preview, and sends posterUrl on create', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-poster-preview');
    URL.revokeObjectURL = vi.fn();

    try {
      const createdWithPoster: EventDto = {
        id: 'evt-poster-1',
        eventCode: 'EVT-POSTER-2027',
        name: 'Poster Arena Show',
        venue: 'Jio World Garden, Mumbai',
        category: 'concert',
        dateTime: futureIso(18),
        ticketPrice: 1999,
        seatsAvailable: 80,
        posterUrl: '/uploads/posters/arena-poster.jpg',
        createdAt: pastIso(1),
        updatedAt: pastIso(1),
      };

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ events: existingEvents }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ posterUrl: '/uploads/posters/arena-poster.jpg' }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ event: createdWithPoster }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      vi.stubGlobal('fetch', fetchMock);

      renderAdminRoute();
      await screen.findByText('Karan Aujla — Demo Concert');
      await user.click(screen.getByRole('button', { name: /create event/i }));

      const fileInput = screen.getByLabelText(/event poster/i, {
        selector: 'input[type="file"]',
      }) as HTMLInputElement;
      const dropzone = screen.getByTestId('poster-dropzone');

      // Reject unsupported file type client-side without calling upload API
      const badFile = new File(['not-an-image'], 'document.pdf', { type: 'application/pdf' });
      fireEvent.drop(dropzone, { dataTransfer: { files: [badFile] } });
      expect(screen.getByRole('alert')).toHaveTextContent(/jpg|jpeg|png|webp/i);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Reject oversized >5MB file client-side via drag-and-drop without calling upload API
      const hugeFile = new File([new Uint8Array(5 * 1024 * 1024 + 10)], 'huge.png', {
        type: 'image/png',
      });
      fireEvent.drop(dropzone, { dataTransfer: { files: [hugeFile] } });
      expect(screen.getByRole('alert')).toHaveTextContent(/5\s*mb/i);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Valid JPEG upload displays preview and sends posterUrl in event creation payload
      const validJpeg = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'stage.jpg', {
        type: 'image/jpeg',
      });
      await user.upload(fileInput, validJpeg);

      const previewImg = await screen.findByRole('img', { name: /poster preview/i });
      expect(previewImg).toHaveAttribute('src', 'http://localhost:5000/uploads/posters/arena-poster.jpg');

      await user.type(screen.getByLabelText(/event code/i), 'EVT-POSTER-2027');
      await user.type(screen.getByLabelText(/event name/i), createdWithPoster.name);
      await user.type(screen.getByLabelText(/venue/i), createdWithPoster.venue);
      await user.type(screen.getByLabelText(/date & time/i), '2027-07-10T19:00');
      await user.type(screen.getByLabelText(/ticket price/i), '1999');
      await user.type(screen.getByLabelText(/seats available/i), '80');
      await user.click(screen.getByRole('button', { name: /publish event/i }));

      await screen.findByText('Poster Arena Show');
      const [, createInit] = fetchMock.mock.calls[2] as [string, RequestInit];
      const submittedBody = JSON.parse(String(createInit.body)) as Record<string, unknown>;
      expect(submittedBody.posterUrl).toBe('/uploads/posters/arena-poster.jpg');

      const createdCard = screen.getByText('Poster Arena Show').closest('article')!;
      expect(
        within(createdCard).getByRole('img', { name: /Poster Arena Show/i })
      ).toHaveAttribute('src', 'http://localhost:5000/uploads/posters/arena-poster.jpg');
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });

  it('displays existing poster in edit mode and supports replacing or removing poster to restore category fallback', async () => {
    signInAs('admin');
    const user = userEvent.setup();

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    URL.revokeObjectURL = vi.fn();

    try {
      const eventWithPoster: EventDto = {
        ...existingEvents[1],
        posterUrl: '/uploads/posters/initial-summit.png',
      };
      const eventWithoutPoster: EventDto = {
        ...existingEvents[1],
        posterUrl: null,
      };

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ events: [eventWithPoster] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ event: eventWithoutPoster }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      vi.stubGlobal('fetch', fetchMock);

      renderAdminRoute();
      const card = (await screen.findByText('Fullstack Engineering Summit')).closest('article')!;
      await user.click(within(card).getByRole('button', { name: /edit/i }));

      const existingPreview = screen.getByRole('img', { name: /poster preview/i });
      expect(existingPreview).toHaveAttribute(
        'src',
        'http://localhost:5000/uploads/posters/initial-summit.png'
      );

      await user.click(screen.getByRole('button', { name: /remove image/i }));
      expect(screen.queryByRole('img', { name: /poster preview/i })).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /update event/i }));
      expect(await screen.findByRole('status')).toHaveTextContent(/updated/i);

      const [, updateInit] = fetchMock.mock.calls[1] as [string, RequestInit];
      const submittedBody = JSON.parse(String(updateInit.body)) as Record<string, unknown>;
      expect(submittedBody.posterUrl).toBeNull();
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});
