import type { AuthSession, UserDto, UserRole } from '../types/api';

const AUTH_STORAGE_KEY = 'eventease_auth';
const VALID_ROLES = new Set<UserRole>(['user', 'admin']);

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  return atob(padded);
}

export function isTokenExpired(token: string): boolean {
  if (!token || typeof token !== 'string') {
    return true;
  }

  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return true;
  }

  try {
    const payload = JSON.parse(decodeBase64Url(parts[1])) as { exp?: unknown };
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      return true;
    }

    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function isValidUserDto(value: unknown): value is UserDto {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === 'string' &&
    candidate.name.trim().length > 0 &&
    typeof candidate.email === 'string' &&
    candidate.email.trim().length > 0 &&
    typeof candidate.role === 'string' &&
    VALID_ROLES.has(candidate.role as UserRole)
  );
}

function readStorageItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted browsing contexts.
  }
}

function removeStorageItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors in restricted browsing contexts.
  }
}

export function saveAuthSession(session: AuthSession): void {
  writeStorageItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

export function clearAuthSession(): void {
  removeStorageItem(AUTH_STORAGE_KEY);
}

export function loadAuthSession(): AuthSession | null {
  const raw = readStorageItem(AUTH_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as { token?: unknown; user?: unknown };
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.token !== 'string' ||
      parsed.token.trim().length === 0 ||
      !isValidUserDto(parsed.user) ||
      isTokenExpired(parsed.token)
    ) {
      clearAuthSession();
      return null;
    }

    return {
      token: parsed.token,
      user: parsed.user,
    };
  } catch {
    clearAuthSession();
    return null;
  }
}
