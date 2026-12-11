import mongoose from 'mongoose';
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

/**
 * Validates that a route parameter is a valid MongoDB ObjectId string.
 */
export function validateObjectId(id: string, entityName: string): string {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new BadRequestError(`Invalid ${entityName} ID format.`);
  }
  return id;
}

/**
 * Validates that a value is a positive whole integer (>= 1).
 */
export function parsePositiveInteger(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new BadRequestError(`${fieldName} must be a positive whole integer.`);
  }
  return value;
}
