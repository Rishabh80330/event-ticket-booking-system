import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from './AuthContext';
import { saveAuthSession } from './authStorage';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './RouteGuards';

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

function LoginProbe() {
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;
  return <div>Login Page (from: {state?.from?.pathname ?? 'none'})</div>;
}

function renderGuardedRoutes(initialEntry: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginProbe />} />
            <Route path="/register" element={<div>Register Page</div>} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/events" element={<div>Events Discovery</div>} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<div>Admin Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('RouteGuards', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('redirects unauthenticated visitors from protected routes to /login preserving destination', () => {
    renderGuardedRoutes('/events');
    expect(screen.getByText('Login Page (from: /events)')).toBeInTheDocument();
  });

  it('redirects unauthenticated visitors from /admin to /login preserving destination', () => {
    renderGuardedRoutes('/admin');
    expect(screen.getByText('Login Page (from: /admin)')).toBeInTheDocument();
  });

  it('allows authenticated users to access protected routes and redirects them from public-only routes', () => {
    saveAuthSession({
      token: createValidToken('user'),
      user: {
        id: 'user-1',
        name: 'Alice',
        email: 'alice@example.com',
        role: 'user',
      },
    });

    const { unmount } = renderGuardedRoutes('/events');
    expect(screen.getByText('Events Discovery')).toBeInTheDocument();
    unmount();

    renderGuardedRoutes('/login');
    expect(screen.getByText('Events Discovery')).toBeInTheDocument();
  });

  it('restricts AdminRoute to admin users and redirects regular users to /events', () => {
    saveAuthSession({
      token: createValidToken('user'),
      user: {
        id: 'user-1',
        name: 'Alice',
        email: 'alice@example.com',
        role: 'user',
      },
    });

    const { unmount } = renderGuardedRoutes('/admin');
    expect(screen.getByText('Events Discovery')).toBeInTheDocument();
    unmount();

    saveAuthSession({
      token: createValidToken('admin'),
      user: {
        id: 'admin-1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
      },
    });

    renderGuardedRoutes('/admin');
    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
  });

  it('preserves search and hash on post-auth redirect and never redirects authenticated users to /login or /register', () => {
    saveAuthSession({
      token: createValidToken('user'),
      user: {
        id: 'user-1',
        name: 'Alice',
        email: 'alice@example.com',
        role: 'user',
      },
    });

    function EventsLocationProbe() {
      const location = useLocation();
      return (
        <div>
          Events Target: {location.pathname}
          {location.search}
          {location.hash}
        </div>
      );
    }

    const { unmount } = render(
      <AuthProvider>
        <MemoryRouter
          initialEntries={[
            {
              pathname: '/login',
              state: { from: { pathname: '/events', search: '?category=concert', hash: '#top' } },
            },
          ]}
        >
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginProbe />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route path="/events" element={<EventsLocationProbe />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByText('Events Target: /events?category=concert#top')).toBeInTheDocument();
    unmount();

    render(
      <AuthProvider>
        <MemoryRouter
          initialEntries={[
            { pathname: '/login', state: { from: { pathname: '/register' } } },
          ]}
        >
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginProbe />} />
              <Route path="/register" element={<div>Register Page</div>} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route path="/events" element={<EventsLocationProbe />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByText('Events Target: /events')).toBeInTheDocument();
  });
});
