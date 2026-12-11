import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { clearAuthSession, saveAuthSession } from './auth/authStorage';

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

describe('Frontend workspace configuration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    clearAuthSession();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders the application root heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'EventEase' })).toBeInTheDocument();
  });

  it('renders the editorial HomePage on / for authenticated users', async () => {
    saveAuthSession({
      token: createValidToken(),
      user: {
        id: 'user-1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      },
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    window.history.pushState({}, '', '/');
    render(<App />);

    expect(await screen.findByRole('region', { name: /browse by category/i })).toBeInTheDocument();
  });
});
