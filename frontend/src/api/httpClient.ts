import { clearAuthSession, loadAuthSession } from '../auth/authStorage';
import type { ApiErrorPayload } from '../types/api';

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export function getApiErrorMessage(error: unknown, fallbackMessage: string): string {
  if (error instanceof ApiError && error.message.trim().length > 0) {
    return error.message;
  }
  return fallbackMessage;
}

export interface HttpRequestOptions extends RequestInit {
  skipAuth?: boolean;
}

export interface HttpClientConfig {
  baseUrl: string;
  getToken: () => string | null;
  onUnauthorized?: () => void;
}

export interface HttpClient {
  request<T>(path: string, options?: HttpRequestOptions): Promise<T>;
}

function buildUrl(baseUrl: string, path: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as ApiErrorPayload;
    if (typeof data?.message === 'string' && data.message.trim().length > 0) {
      return data.message;
    }
  } catch {
    // Fall back to HTTP status text when response body is not JSON.
  }

  return response.statusText || 'Request failed. Please try again.';
}

export function createHttpClient(config: HttpClientConfig): HttpClient {
  return {
    async request<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
      const { skipAuth = false, headers: customHeaders, ...init } = options;
      const headers = new Headers(customHeaders);
      const isFormDataBody = typeof FormData !== 'undefined' && init.body instanceof FormData;

      if (!isFormDataBody && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      if (!skipAuth) {
        const token = config.getToken();
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
      }

      const response = await fetch(buildUrl(config.baseUrl, path), {
        ...init,
        headers,
      });

      if (!response.ok) {
        const message = await parseErrorMessage(response);
        if (response.status === 401 && !skipAuth) {
          config.onUnauthorized?.();
        }
        throw new ApiError(message, response.status);
      }

      if (response.status === 204) {
        return undefined as T;
      }

      return (await response.json()) as T;
    },
  };
}

let unauthorizedListener: (() => void) | null = null;

export function setUnauthorizedListener(listener: (() => void) | null): void {
  unauthorizedListener = listener;
}

const DEFAULT_API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  'http://localhost:5000/api';

function deriveApiOrigin(apiBaseUrl: string): string {
  try {
    return new URL(apiBaseUrl).origin;
  } catch {
    return 'http://localhost:5000';
  }
}

export const API_ORIGIN = deriveApiOrigin(DEFAULT_API_BASE_URL);

export function resolveApiAssetUrl(assetPath: string | null | undefined): string | null {
  const trimmed = assetPath?.trim();
  if (!trimmed) {
    return null;
  }

  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }

  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${API_ORIGIN}${normalizedPath}`;
}

export const apiClient = createHttpClient({
  baseUrl: DEFAULT_API_BASE_URL,
  getToken: () => loadAuthSession()?.token ?? null,
  onUnauthorized: () => {
    clearAuthSession();
    unauthorizedListener?.();
  },
});
