import mongoose from 'mongoose';
import { BadRequestError } from '../errors/AppError';
import { assertJsonObject } from './validationUtils';

export interface BookTicketsInput {
  tickets: number;
}

export function validateBookingId(id: string): string {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new BadRequestError('Invalid booking ID format.');
  }
  return id;
}

export function validateBookTicketsInput(payload: unknown): BookTicketsInput {
  const record = assertJsonObject(payload);

  if (
    typeof record.tickets !== 'number' ||
    !Number.isInteger(record.tickets) ||
    record.tickets < 1
  ) {
    throw new BadRequestError('tickets must be a whole integer of at least 1.');
  }

  return {
    tickets: record.tickets,
  };
}
