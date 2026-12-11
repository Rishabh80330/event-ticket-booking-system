import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { loadAuthSession } from '../auth/authStorage';
import RegisterPage from './RegisterPage';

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

function renderRegisterPage() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<div>Login Destination</div>} />
          <Route path="/events" element={<div>Events Destination</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('RegisterPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders accessible registration controls and sign-in link', () => {
    renderRegisterPage();

    expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  });

  it('validates name, email format, minimum password length, and confirmation before calling the API', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderRegisterPage();

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/name is required/i);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/full name/i), 'Alice Johnson');
    await user.type(screen.getByLabelText(/email/i), 'invalid-email');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/email/i));
    await user.clear(screen.getByLabelText(/^password$/i));
    await user.clear(screen.getByLabelText(/confirm password/i));
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.type(screen.getByLabelText(/confirm password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/^password$/i));
    await user.clear(screen.getByLabelText(/confirm password/i));
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Different123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers the user without a role field, signs in automatically, and navigates to /events', async () => {
    const user = userEvent.setup();
    const token = createValidToken();
    const registeredUser = {
      id: 'user-1',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'user',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ user: registeredUser }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ user: registeredUser, token }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), 'Alice Johnson');
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText('Events Destination')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [regUrl, regInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(regUrl).toMatch(/\/auth\/register$/);
    const regBody = JSON.parse(String(regInit.body)) as Record<string, unknown>;
    expect(regBody).toEqual({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(regBody.role).toBeUndefined();

    expect(loadAuthSession()).toEqual({ token, user: registeredUser });
  });

  it('displays server 409 duplicate email error while keeping name and email inputs', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'An account with this email already exists.' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), 'Alice Johnson');
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists.'
    );
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Alice Johnson');
    expect(screen.getByLabelText(/email/i)).toHaveValue('alice@example.com');
  });

  it('enforces backend name (120) and password (128) max lengths, consecutive-dot email rejection, and aria-invalid', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderRegisterPage();

    const nameInput = screen.getByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);
    const submitBtn = screen.getByRole('button', { name: /create account/i });

    await user.click(nameInput);
    await user.paste('A'.repeat(121));
    await user.type(emailInput, 'alice@example.com');
    await user.type(passwordInput, 'Password123!');
    await user.type(confirmInput, 'Password123!');
    await user.click(submitBtn);

    expect(screen.getByRole('alert')).toHaveTextContent(/120 characters/i);
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(nameInput);
    await user.type(nameInput, 'Alice Johnson');
    await user.clear(emailInput);
    await user.type(emailInput, 'alice..bob@example.com');
    await user.click(submitBtn);

    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();

    await user.clear(emailInput);
    await user.type(emailInput, 'alice@example.com');
    await user.clear(passwordInput);
    await user.clear(confirmInput);
    const tooLongPassword = 'P'.repeat(129);
    await user.click(passwordInput);
    await user.paste(tooLongPassword);
    await user.click(confirmInput);
    await user.paste(tooLongPassword);
    await user.click(submitBtn);

    expect(screen.getByRole('alert')).toHaveTextContent(/128 characters/i);
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('communicates partial success and guides user to sign in without re-registering when auto-login fails', async () => {
    const user = userEvent.setup();
    const registeredUser = {
      id: 'user-1',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'user',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ user: registeredUser }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Internal server error.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), 'Alice Johnson');
    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      /account was created, but automatic sign-in failed/i
    );
    expect(screen.queryByRole('button', { name: /create account/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue to sign in/i })).toHaveAttribute(
      'href',
      '/login'
    );
    expect(loadAuthSession()).toBeNull();
  });
});
