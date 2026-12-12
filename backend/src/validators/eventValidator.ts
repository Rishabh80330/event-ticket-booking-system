import { BadRequestError } from '../errors/AppError';
import { isValidUploadedPosterUrl } from '../utils/posterStorage';
import {
  assertJsonObject,
  parsePositiveInteger,
  validateObjectId,
} from './validationUtils';

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  posterUrl?: string | null;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
}

export interface AddSeatsInput {
  seats: number;
}

function parseRequiredString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestError(`${fieldName} is required and cannot be empty.`);
  }
  return value.trim();
}

function parseFutureDate(value: unknown): Date {
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw new BadRequestError('A valid future event dateTime is required.');
  }

  if (typeof value === 'string' && value.trim().length === 0) {
    throw new BadRequestError('A valid future event dateTime is required.');
  }

  const parsed = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError('Event dateTime must be a valid ISO date.');
  }

  if (parsed.getTime() <= Date.now()) {
    throw new BadRequestError('Event dateTime must be in the future.');
  }

  return parsed;
}

function parseTicketPrice(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BadRequestError('ticketPrice must be a non-negative number.');
  }
  return value;
}

function parseSeatsAvailable(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new BadRequestError('seatsAvailable must be a non-negative whole integer.');
  }
  return value;
}

function parseOptionalPosterUrl(value: unknown): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new BadRequestError('posterUrl must be a string path or null.');
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (!isValidUploadedPosterUrl(trimmed)) {
    throw new BadRequestError(
      'posterUrl must reference an uploaded JPG, PNG, or WebP poster asset.'
    );
  }

  return trimmed;
}

export function validateEventId(id: string): string {
  return validateObjectId(id, 'event');
}

export function validateCreateEventInput(payload: unknown): CreateEventInput {
  const record = assertJsonObject(payload);
  const posterUrl = parseOptionalPosterUrl(record.posterUrl);

  return {
    eventCode: parseRequiredString(record.eventCode, 'eventCode').toUpperCase(),
    name: parseRequiredString(record.name, 'name'),
    venue: parseRequiredString(record.venue, 'venue'),
    category: parseRequiredString(record.category, 'category').toLowerCase(),
    dateTime: parseFutureDate(record.dateTime),
    ticketPrice: parseTicketPrice(record.ticketPrice),
    seatsAvailable: parseSeatsAvailable(record.seatsAvailable),
    ...(posterUrl !== undefined ? { posterUrl } : {}),
  };
}

export function validateUpdateEventInput(payload: unknown): UpdateEventInput {
  const record = assertJsonObject(payload);
  const updates: UpdateEventInput = {};

  if (record.eventCode !== undefined) {
    updates.eventCode = parseRequiredString(record.eventCode, 'eventCode').toUpperCase();
  }
  if (record.name !== undefined) {
    updates.name = parseRequiredString(record.name, 'name');
  }
  if (record.venue !== undefined) {
    updates.venue = parseRequiredString(record.venue, 'venue');
  }
  if (record.category !== undefined) {
    updates.category = parseRequiredString(record.category, 'category').toLowerCase();
  }
  if (record.dateTime !== undefined) {
    updates.dateTime = parseFutureDate(record.dateTime);
  }
  if (record.ticketPrice !== undefined) {
    updates.ticketPrice = parseTicketPrice(record.ticketPrice);
  }
  if (record.seatsAvailable !== undefined) {
    updates.seatsAvailable = parseSeatsAvailable(record.seatsAvailable);
  }
  if (record.posterUrl !== undefined) {
    updates.posterUrl = parseOptionalPosterUrl(record.posterUrl);
  }

  if (Object.keys(updates).length === 0) {
    throw new BadRequestError('At least one valid event field must be provided for update.');
  }

  return updates;
}

function parseOptionalQueryDate(rawValue: unknown, fieldName: string): Date | undefined {
  if (rawValue === undefined) {
    return undefined;
  }
  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    throw new BadRequestError(`${fieldName} must be a valid date.`);
  }
  const parsed = new Date(rawValue.trim());
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError(`${fieldName} must be a valid date.`);
  }
  return parsed;
}

function parseOptionalQueryPrice(rawValue: unknown, fieldName: string): number | undefined {
  if (rawValue === undefined) {
    return undefined;
  }
  if (typeof rawValue !== 'string' || rawValue.trim().length === 0) {
    throw new BadRequestError(`${fieldName} must be a non-negative number.`);
  }
  const parsed = Number(rawValue.trim());
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new BadRequestError(`${fieldName} must be a non-negative number.`);
  }
  return parsed;
}

function parseOptionalQueryText(rawValue: unknown, fieldName: string): string | undefined {
  if (rawValue === undefined) {
    return undefined;
  }
  if (typeof rawValue !== 'string') {
    throw new BadRequestError(`${fieldName} must be a valid string.`);
  }
  const trimmed = rawValue.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function validateEventSearchQuery(query: Record<string, unknown>): EventSearchFilters {
  const filters: EventSearchFilters = {};

  filters.name = parseOptionalQueryText(query.name, 'name');
  filters.venue = parseOptionalQueryText(query.venue, 'venue');
  const category = parseOptionalQueryText(query.category, 'category');
  if (category) {
    filters.category = category.toLowerCase();
  }

  filters.startDate = parseOptionalQueryDate(query.startDate, 'startDate');
  filters.endDate = parseOptionalQueryDate(query.endDate, 'endDate');

  if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
    throw new BadRequestError('startDate must not be after endDate.');
  }

  filters.minPrice = parseOptionalQueryPrice(query.minPrice, 'minPrice');
  filters.maxPrice = parseOptionalQueryPrice(query.maxPrice, 'maxPrice');

  if (
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
  ) {
    throw new BadRequestError('minPrice must not exceed maxPrice.');
  }

  return filters;
}

export function validateAddSeatsInput(payload: unknown): AddSeatsInput {
  const record = assertJsonObject(payload);

  return {
    seats: parsePositiveInteger(record.seats, 'seats'),
  };
}
