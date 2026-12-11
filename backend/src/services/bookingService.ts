import mongoose from 'mongoose';
import { BOOKING_STATUS, BookingStatus } from '../constants/bookingStatus';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import Booking, { IBooking, IEventSnapshot } from '../models/Booking';
import Event from '../models/Event';
import { validateBookTicketsInput } from '../validators/bookingValidator';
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
}

export interface BookTicketsResult {
  booking: BookingDto;
  seatsAvailable: number;
}

function buildEventSnapshot(source: IEventSnapshot): IEventSnapshot {
  return {
    eventCode: source.eventCode,
    name: source.name,
    venue: source.venue,
    category: source.category,
    dateTime: source.dateTime,
    ticketPrice: source.ticketPrice,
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
  };
}

function calculateTotalPrice(ticketPrice: number, tickets: number): number {
  return Math.round(ticketPrice * tickets * 100) / 100;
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

/**
 * Atomically reserves seats and creates a confirmed booking inside a MongoDB transaction.
 * MongoDB's withTransaction() retries transient WiredTiger write conflicts safely.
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

  const session = await mongoose.startSession();
  let result: BookTicketsResult | undefined;

  try {
    await session.withTransaction(async () => {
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

      result = {
        booking: toBookingDto(createdBooking),
        seatsAvailable: updatedEvent.seatsAvailable,
      };
    });
  } finally {
    await session.endSession();
  }

  if (!result) {
    throw new Error('Booking transaction completed without a result.');
  }

  return result;
}

export async function getUserBookings(userId: string): Promise<BookingDto[]> {
  const bookings = await Booking.find({ user: userId }).sort({ bookedAt: -1 });
  return bookings.map(toBookingDto);
}
