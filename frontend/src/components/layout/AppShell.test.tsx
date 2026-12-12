import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../../auth/AuthContext';
import { loadAuthSession, saveAuthSession } from '../../auth/authStorage';
import { ProtectedRoute } from '../../auth/RouteGuards';
import { AppShell } from './AppShell';

function createValidToken(role: 'user' | 'admin'): string {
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

function renderShellWithUser(role: 'user' | 'admin') {
  saveAuthSession({
    token: createValidToken(role),
    user: {
      id: 'user-1',
      name: role === 'admin' ? 'Admin Taylor' : 'Alice Johnson',
      email: `${role}@example.com`,
      role,
    },
  });

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route element={<ProtectedRoute />}>
            <Route
              path="/events"
              element={
                <AppShell>
                  <div>Events Content</div>
                </AppShell>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('AppShell', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('hides Admin navigation link for regular users and displays it for admins', () => {
    const { unmount } = renderShellWithUser('user');
    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    unmount();

    renderShellWithUser('admin');
    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  });

  it('signs out the user, clears persisted session, and redirects protected routes to /login', async () => {
    const user = userEvent.setup();
    renderShellWithUser('user');

    expect(loadAuthSession()).not.toBeNull();
    await user.click(screen.getByRole('button', { name: /sign out/i }));

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(loadAuthSession()).toBeNull();
  });

  it('displays My Bookings navigation link for authenticated users', () => {
    renderShellWithUser('user');
    expect(screen.getByRole('link', { name: /my bookings/i })).toHaveAttribute('href', '/bookings');
  });
});

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location-probe">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderInteractiveShell(initialEntry = '/events', role: 'user' | 'admin' = 'user') {
  saveAuthSession({
    token: createValidToken(role),
    user: {
      id: 'user-1',
      name: role === 'admin' ? 'Admin Taylor' : 'Alice Johnson',
      email: `${role}@example.com`,
      role,
    },
  });

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route element={<ProtectedRoute />}>
            <Route
              path="/"
              element={
                <AppShell>
                  <LocationProbe />
                </AppShell>
              }
            />
            <Route
              path="/events"
              element={
                <AppShell>
                  <LocationProbe />
                </AppShell>
              }
            />
            <Route
              path="/bookings"
              element={
                <AppShell>
                  <LocationProbe />
                </AppShell>
              }
            />
            <Route
              path="/admin"
              element={
                <AppShell>
                  <LocationProbe />
                </AppShell>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('AppShell Slice 12A redesign — brand navigation, city filter, quick search & mobile drawer', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders BrandLogo linking to /, primary Home link, Footer, and role-appropriate links', () => {
    const { unmount } = renderInteractiveShell('/events', 'user');

    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('link', { name: /eventease/i })).toHaveAttribute('href', '/');
    expect(within(banner).getByRole('link', { name: /^home$/i })).toHaveAttribute('href', '/');
    expect(within(banner).getByRole('link', { name: /^events$/i })).toHaveAttribute(
      'href',
      '/events'
    );
    expect(within(banner).getByRole('link', { name: /^my bookings$/i })).toHaveAttribute(
      'href',
      '/bookings'
    );
    expect(within(banner).queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    unmount();

    renderInteractiveShell('/events', 'admin');
    expect(within(screen.getByRole('banner')).getByRole('link', { name: /^admin$/i })).toHaveAttribute(
      'href',
      '/admin'
    );
  });

  it('navigates to /events?venue=<city> when selecting a city and resets to /events for All Cities', async () => {
    const user = userEvent.setup();
    renderInteractiveShell('/');

    const citySelect = screen.getByLabelText(/select city/i);
    await user.selectOptions(citySelect, 'Mumbai');
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/events?venue=Mumbai');

    await user.selectOptions(citySelect, '');
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/events');
  });

  it('navigates to /events?name=<query> on quick search submission and ignores blank search', async () => {
    const user = userEvent.setup();
    renderInteractiveShell('/');

    const searchInput = screen.getByRole('searchbox', { name: /quick search events/i });
    await user.type(searchInput, '   ');
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/');

    await user.clear(searchInput);
    await user.type(searchInput, 'Symphony Night');
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('location-probe')).toHaveTextContent('/events?name=Symphony+Night');
  });

  it('toggles mobile navigation keyboard-accessibly and closes on link click or Escape', async () => {
    const user = userEvent.setup();
    renderInteractiveShell('/events');

    const toggleButton = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('mobile-navigation')).toBeNull();

    toggleButton.focus();
    await user.keyboard('{Enter}');
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');

    const mobileNav = document.getElementById('mobile-navigation');
    expect(mobileNav).not.toBeNull();

    // Closes cleanly on Escape
    await user.keyboard('{Escape}');
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('mobile-navigation')).toBeNull();

    // Re-open and click My Bookings in mobile drawer -> navigates and closes drawer
    await user.click(toggleButton);
    const openedDrawer = document.getElementById('mobile-navigation')!;
    await user.click(within(openedDrawer).getByRole('link', { name: /my bookings/i }));

    expect(screen.getByTestId('location-probe')).toHaveTextContent('/bookings');
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('mobile-navigation')).toBeNull();
  });

  it('returns focus to mobile toggle on Escape from inside drawer and supports mobile city selection', async () => {
    const user = userEvent.setup();
    renderInteractiveShell('/events?name=Jazz');

    expect(
      (screen.getByRole('searchbox', { name: /quick search events/i }) as HTMLInputElement).value
    ).toBe('Jazz');

    const toggleButton = screen.getByRole('button', { name: /toggle navigation menu/i });
    await user.click(toggleButton);

    const drawer = document.getElementById('mobile-navigation')!;
    const mobileCitySelect = within(drawer).getByLabelText(/mobile select city/i);
    mobileCitySelect.focus();
    await user.keyboard('{Escape}');

    expect(document.getElementById('mobile-navigation')).toBeNull();
    expect(document.activeElement).toBe(toggleButton);

    await user.click(toggleButton);
    await user.selectOptions(
      within(document.getElementById('mobile-navigation')!).getByLabelText(/mobile select city/i),
      'Bengaluru'
    );

    expect(screen.getByTestId('location-probe')).toHaveTextContent('/events?venue=Bengaluru');
    expect(document.getElementById('mobile-navigation')).toBeNull();
  });

  it('renders a horizontal category navigation bar for supported EventEase categories only', () => {
    renderInteractiveShell('/events?category=movies');

    const banner = screen.getByRole('banner');
    const categoryNav = within(banner).getByRole('navigation', { name: /event categories/i });

    expect(within(categoryNav).getByRole('link', { name: /^movies$/i })).toHaveAttribute(
      'href',
      '/events?category=movies'
    );
    expect(within(categoryNav).getByRole('link', { name: /^movies$/i }).className).toContain(
      'text-[#6D35D4]'
    );
    expect(within(categoryNav).getByRole('link', { name: /^comedy$/i })).toHaveAttribute(
      'href',
      '/events?category=comedy'
    );
    expect(within(categoryNav).getByRole('link', { name: /^concerts$/i })).toHaveAttribute(
      'href',
      '/events?category=concert'
    );
    expect(within(categoryNav).getByRole('link', { name: /^theatre$/i })).toHaveAttribute(
      'href',
      '/events?category=theatre'
    );
    expect(within(categoryNav).getByRole('link', { name: /^sports$/i })).toHaveAttribute(
      'href',
      '/events?category=sports'
    );
    expect(within(categoryNav).getByRole('link', { name: /^conferences$/i })).toHaveAttribute(
      'href',
      '/events?category=conference'
    );

    expect(within(categoryNav).queryByRole('link', { name: /dining|stores|restaurants/i })).not.toBeInTheDocument();

    const main = screen.getByRole('main');
    expect(main.className).toContain('w-full');
    expect(main.className).toContain('min-w-0');
    expect(banner.className).toContain('min-w-0');
  });
});
