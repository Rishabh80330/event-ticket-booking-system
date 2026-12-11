import { BadRequestError } from '../errors/AppError';

/**
 * Ensures an incoming request payload is a non-null, non-array JSON object.
 */
export function assertJsonObject(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new BadRequestError('Request body must be a valid JSON object.');
  }
  return payload as Record<string, unknown>;
}
