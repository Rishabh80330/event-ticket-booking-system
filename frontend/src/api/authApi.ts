import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from '../types/api';
import { apiClient } from './httpClient';

export function registerAccount(payload: RegisterRequest): Promise<RegisterResponse> {
  return apiClient.request<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: payload.name,
      email: payload.email,
      password: payload.password,
    }),
    skipAuth: true,
  });
}

export function loginAccount(payload: LoginRequest): Promise<LoginResponse> {
  return apiClient.request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: payload.email,
      password: payload.password,
    }),
    skipAuth: true,
  });
}
