export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_NAME_LENGTH = 120;
export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export type LoginField = 'email' | 'password';
export type RegisterField = 'name' | 'email' | 'password' | 'confirmPassword';

export interface ValidationIssue<TField extends string> {
  field: TField;
  message: string;
}

export function isValidEmail(rawEmail: string): boolean {
  const email = rawEmail.trim().toLowerCase();
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH || email.includes('..')) {
    return false;
  }
  return EMAIL_REGEX.test(email);
}

export function validateLoginForm(
  email: string,
  password: string
): ValidationIssue<LoginField> | null {
  if (!isValidEmail(email)) {
    return { field: 'email', message: 'Please enter a valid email address.' };
  }

  if (password.length === 0) {
    return { field: 'password', message: 'Password is required.' };
  }

  return null;
}

export function validateRegisterForm(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): ValidationIssue<RegisterField> | null {
  const trimmedName = input.name.trim();
  if (trimmedName.length === 0) {
    return { field: 'name', message: 'Name is required.' };
  }

  if (trimmedName.length > MAX_NAME_LENGTH) {
    return {
      field: 'name',
      message: `Name must not exceed ${MAX_NAME_LENGTH} characters.`,
    };
  }

  if (!isValidEmail(input.email)) {
    return { field: 'email', message: 'Please enter a valid email address.' };
  }

  if (input.password.length < MIN_PASSWORD_LENGTH) {
    return {
      field: 'password',
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }

  if (input.password.length > MAX_PASSWORD_LENGTH) {
    return {
      field: 'password',
      message: `Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`,
    };
  }

  if (input.password !== input.confirmPassword) {
    return { field: 'confirmPassword', message: 'Passwords do not match.' };
  }

  return null;
}
