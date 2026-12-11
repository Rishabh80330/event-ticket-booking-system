import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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
