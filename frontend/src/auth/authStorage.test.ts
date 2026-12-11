import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthSession,
  isTokenExpired,
  loadAuthSession,
  saveAuthSession,
} from './authStorage';

function createJwtWithExp(expOffsetSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: 'user-1',
      role: 'user',
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
    })
  );
  return `${header}.${payload}.signature`;
}

describe('authStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('saves, loads, and clears a valid auth session', () => {
    const token = createJwtWithExp(3600);
    const session = {
      token,
      user: {
        id: 'user-1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user' as const,
      },
    };

    saveAuthSession(session);
    expect(loadAuthSession()).toEqual(session);

    clearAuthSession();
    expect(loadAuthSession()).toBeNull();
  });

  it('returns null and removes corrupted data when stored JSON is invalid', () => {
    localStorage.setItem('eventease_auth', '{invalid-json');
    expect(loadAuthSession()).toBeNull();
    expect(localStorage.getItem('eventease_auth')).toBeNull();
  });

  it('returns null and clears storage when session fields are missing or malformed', () => {
    const validToken = createJwtWithExp(3600);
    const malformedPayloads = [
      JSON.stringify({ user: { id: '1', name: 'Alice', email: 'a@b.com', role: 'user' } }),
      JSON.stringify({ token: validToken }),
      JSON.stringify({
        token: validToken,
        user: { id: '1', name: 'Alice', email: 'a@b.com', role: 'superadmin' },
      }),
      JSON.stringify({
        token: validToken,
        user: { id: '', name: 'Alice', email: 'a@b.com', role: 'user' },
      }),
    ];

    for (const payload of malformedPayloads) {
      localStorage.setItem('eventease_auth', payload);
      expect(loadAuthSession()).toBeNull();
      expect(localStorage.getItem('eventease_auth')).toBeNull();
    }
  });

  it('detects expired JWT tokens and clears stale sessions on load', () => {
    const expiredToken = createJwtWithExp(-60);
    const validToken = createJwtWithExp(3600);

    expect(isTokenExpired(expiredToken)).toBe(true);
    expect(isTokenExpired(validToken)).toBe(false);

    saveAuthSession({
      token: expiredToken,
      user: {
        id: 'user-1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      },
    });

    expect(loadAuthSession()).toBeNull();
    expect(localStorage.getItem('eventease_auth')).toBeNull();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles localStorage access errors safely without crashing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(loadAuthSession()).toBeNull();
    expect(() =>
      saveAuthSession({
        token: createJwtWithExp(3600),
        user: { id: '1', name: 'Alice', email: 'alice@example.com', role: 'user' },
      })
    ).not.toThrow();
    expect(() => clearAuthSession()).not.toThrow();
  });
});
