import {
  assertJsonObject,
  parsePositiveInteger,
  validateObjectId,
} from './validationUtils';

export interface BookTicketsInput {
  tickets: number;
}

export function validateBookingId(id: string): string {
  return validateObjectId(id, 'booking');
}

export function validateBookTicketsInput(payload: unknown): BookTicketsInput {
  const record = assertJsonObject(payload);

  return {
    tickets: parsePositiveInteger(record.tickets, 'tickets'),
  };
}
