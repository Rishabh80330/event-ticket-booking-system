import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { loginAccount, registerAccount } from '../api/authApi';
import { setUnauthorizedListener } from '../api/httpClient';
import type { AuthSession, LoginRequest, RegisterRequest, UserDto } from '../types/api';
import { clearAuthSession, loadAuthSession, saveAuthSession } from './authStorage';

export class RegistrationAutoLoginError extends Error {
  public readonly registeredEmail: string;

  constructor(registeredEmail: string) {
    super('Your account was created, but automatic sign-in failed. Please sign in to continue.');
    this.name = 'RegistrationAutoLoginError';
    this.registeredEmail = registeredEmail;
    Object.setPrototypeOf(this, RegistrationAutoLoginError.prototype);
  }
}

export interface AuthContextValue {
  user: UserDto | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (credentials: LoginRequest) => Promise<AuthSession>;
  register: (input: RegisterRequest) => Promise<AuthSession>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => loadAuthSession());

  const logout = useCallback(() => {
    clearAuthSession();
    setSession(null);
  }, []);

  useEffect(() => {
    setUnauthorizedListener(logout);
    return () => {
      setUnauthorizedListener(null);
    };
  }, [logout]);

  const login = useCallback(async (credentials: LoginRequest): Promise<AuthSession> => {
    const response = await loginAccount({
      email: credentials.email.trim().toLowerCase(),
      password: credentials.password,
    });

    const nextSession: AuthSession = {
      user: response.user,
      token: response.token,
    };

    saveAuthSession(nextSession);
    setSession(nextSession);
    return nextSession;
  }, []);

  const register = useCallback(
    async (input: RegisterRequest): Promise<AuthSession> => {
      const normalizedEmail = input.email.trim().toLowerCase();
      await registerAccount({
        name: input.name.trim(),
        email: normalizedEmail,
        password: input.password,
      });

      try {
        return await login({
          email: normalizedEmail,
          password: input.password,
        });
      } catch {
        throw new RegistrationAutoLoginError(normalizedEmail);
      }
    },
    [login]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token && session?.user),
      isAdmin: session?.user.role === 'admin',
      login,
      register,
      logout,
    }),
    [session, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
