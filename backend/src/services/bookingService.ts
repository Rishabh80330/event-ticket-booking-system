import mongoose from 'mongoose';
import { BOOKING_STATUS, BookingStatus } from '../constants/bookingStatus';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../errors/AppError';
import Booking, { IBooking, IEventSnapshot } from '../models/Booking';
import Event from '../models/Event';
import { validateBookingId, validateBookTicketsInput } from '../validators/bookingValidator';
import { validateEventId } from '../validators/eventValidator';

export interface BookingDto {
  id: string;
  user: string;
  event: string;
  eventSnapshot: IEventSnapshot;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
}

export interface BookTicketsResult {
  booking: BookingDto;
  seatsAvailable: number;
}

export type CancelBookingResult = BookTicketsResult;

function buildEventSnapshot(source: IEventSnapshot): IEventSnapshot {
  return {
    eventCode: source.eventCode,
    name: source.name,
    venue: source.venue,
    category: source.category,
    dateTime: source.dateTime,
    ticketPrice: source.ticketPrice,
    posterUrl: source.posterUrl ?? null,
  };
}

function toBookingDto(booking: IBooking): BookingDto {
  return {
    id: booking._id.toString(),
    user: booking.user.toString(),
    event: booking.event.toString(),
    eventSnapshot: buildEventSnapshot(booking.eventSnapshot),
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancelledAt: booking.cancelledAt ?? null,
  };
}

function calculateTotalPrice(ticketPrice: number, tickets: number): number {
  return Math.round(ticketPrice * tickets * 100) / 100;
}

/**
 * Executes work inside a MongoDB ACID transaction, leveraging the driver's
 * built-in transient conflict retry loop and guaranteeing session cleanup.
 */
async function runInTransaction<T>(
  operationName: string,
  work: (session: mongoose.ClientSession) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  let result: T | undefined;

  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
  } finally {
    await session.endSession();
  }

  if (result === undefined) {
    throw new Error(`${operationName} transaction completed without a result.`);
  }

  return result;
}

async function resolveBookingFailureError(
  eventId: string,
  now: Date,
  session: mongoose.ClientSession
): Promise<Error> {
  const existingEvent = await Event.findById(eventId).session(session);
  if (!existingEvent) {
    return new NotFoundError('Event not found.');
  }
  if (existingEvent.dateTime <= now) {
    return new BadRequestError('Cannot book tickets for a past or started event.');
  }
  return new ConflictError('Not enough seats available.');
}

async function validateCancellableBooking(
  bookingId: string,
  userId: string,
  now: Date,
  session: mongoose.ClientSession
): Promise<void> {
  const existingBooking = await Booking.findById(bookingId).session(session);
  if (!existingBooking) {
    throw new NotFoundError('Booking not found.');
  }

  if (existingBooking.user.toString() !== userId) {
    throw new ForbiddenError('You do not have permission to cancel this booking.');
  }

  if (existingBooking.status !== BOOKING_STATUS.CONFIRMED) {
    throw new ConflictError('Booking is already cancelled.');
  }

  const associatedEvent = await Event.findById(existingBooking.event).session(session);
  if (!associatedEvent) {
    throw new NotFoundError('Associated event not found.');
  }

  if (associatedEvent.dateTime <= now) {
    throw new BadRequestError('Cannot cancel a booking after the event has started.');
  }
}

/**
 * Atomically reserves seats and creates a confirmed booking inside a MongoDB transaction.
 */
export async function bookEventTickets(
  userId: string,
  rawEventId: string,
  payload: unknown
): Promise<BookTicketsResult> {
  const eventId = validateEventId(rawEventId);
  const { tickets } = validateBookTicketsInput(payload);

  // Ensure the bookings collection and indexes exist before concurrent transactions begin.
  await Booking.init();

  return runInTransaction('Booking', async (session) => {
    const now = new Date();

    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        dateTime: { $gt: now },
        seatsAvailable: { $gte: tickets },
      },
      {
        $inc: { seatsAvailable: -tickets },
      },
      {
        returnDocument: 'after',
        session,
      }
    );

    if (!updatedEvent) {
      throw await resolveBookingFailureError(eventId, now, session);
    }

    const [createdBooking] = await Booking.create(
      [
        {
          user: userId,
          event: updatedEvent._id,
          eventSnapshot: buildEventSnapshot(updatedEvent),
          tickets,
          totalPrice: calculateTotalPrice(updatedEvent.ticketPrice, tickets),
          bookedAt: now,
          status: BOOKING_STATUS.CONFIRMED,
        },
      ],
      { session }
    );

    return {
      booking: toBookingDto(createdBooking),
      seatsAvailable: updatedEvent.seatsAvailable,
    };
  });
}

export async function getUserBookings(userId: string): Promise<BookingDto[]> {
  const bookings = await Booking.find({ user: userId }).sort({ bookedAt: -1 });
  return bookings.map(toBookingDto);
}

/**
 * Cancels a confirmed booking owned by the user before the event starts.
 * Uses a conditional confirmed->cancelled transition and restores seats atomically
 * within the same MongoDB transaction so double-cancellation cannot restore seats twice.
 */
export async function cancelUserBooking(
  userId: string,
  rawBookingId: string
): Promise<CancelBookingResult> {
  const bookingId = validateBookingId(rawBookingId);

  return runInTransaction('Cancellation', async (session) => {
    const now = new Date();

    await validateCancellableBooking(bookingId, userId, now, session);

    const cancelledBooking = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        user: userId,
        status: BOOKING_STATUS.CONFIRMED,
      },
      {
        $set: {
          status: BOOKING_STATUS.CANCELLED,
          cancelledAt: now,
        },
      },
      {
        returnDocument: 'after',
        session,
      }
    );

    if (!cancelledBooking) {
      throw new ConflictError('Booking is already cancelled.');
    }

    const updatedEvent = await Event.findByIdAndUpdate(
      cancelledBooking.event,
      { $inc: { seatsAvailable: cancelledBooking.tickets } },
      { returnDocument: 'after', session }
    );

    if (!updatedEvent) {
      throw new NotFoundError('Associated event not found.');
    }

    return {
      booking: toBookingDto(cancelledBooking),
      seatsAvailable: updatedEvent.seatsAvailable,
    };
  });
}
