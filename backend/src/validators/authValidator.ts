import { BadRequestError } from '../errors/AppError';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME_LENGTH = 120;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

function assertJsonObject(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new BadRequestError('Request body must be a valid JSON object.');
  }
  return payload as Record<string, unknown>;
}

function isValidEmail(email: string): boolean {
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH || email.includes('..')) {
    return false;
  }
  return EMAIL_REGEX.test(email);
}

function validateAndNormalizeEmail(rawEmail: unknown): string {
  if (typeof rawEmail !== 'string') {
    throw new BadRequestError('A valid email address is required.');
  }

  const normalizedEmail = rawEmail.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw new BadRequestError('A valid email address is required.');
  }

  return normalizedEmail;
}

/**
 * Validates and normalizes public user registration input.
 * Intentionally extracts only permitted fields so client-supplied roles are ignored.
 */
export function validateRegisterInput(payload: unknown): RegisterInput {
  const record = assertJsonObject(payload);

  if (typeof record.name !== 'string') {
    throw new BadRequestError('Name is required and cannot be empty.');
  }

  const trimmedName = record.name.trim();
  if (trimmedName.length === 0) {
    throw new BadRequestError('Name is required and cannot be empty.');
  }

  if (trimmedName.length > MAX_NAME_LENGTH) {
    throw new BadRequestError(`Name must not exceed ${MAX_NAME_LENGTH} characters.`);
  }

  const normalizedEmail = validateAndNormalizeEmail(record.email);

  if (typeof record.password !== 'string' || record.password.length === 0) {
    throw new BadRequestError('Password is required.');
  }

  if (record.password.length < MIN_PASSWORD_LENGTH) {
    throw new BadRequestError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }

  if (record.password.length > MAX_PASSWORD_LENGTH) {
    throw new BadRequestError(`Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`);
  }

  return {
    name: trimmedName,
    email: normalizedEmail,
    password: record.password,
  };
}

/**
 * Validates and normalizes user login credentials.
 */
export function validateLoginInput(payload: unknown): LoginInput {
  const record = assertJsonObject(payload);
  const normalizedEmail = validateAndNormalizeEmail(record.email);

  if (typeof record.password !== 'string' || record.password.length === 0) {
    throw new BadRequestError('Password is required.');
  }

  return {
    email: normalizedEmail,
    password: record.password,
  };
}
