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

function toBookingDto(booking: IBooking): BookingDto {
  return {
    id: booking._id.toString(),
    user: booking.user.toString(),
    event: booking.event.toString(),
    eventSnapshot: {
      eventCode: booking.eventSnapshot.eventCode,
      name: booking.eventSnapshot.name,
      venue: booking.eventSnapshot.venue,
      category: booking.eventSnapshot.category,
      dateTime: booking.eventSnapshot.dateTime,
      ticketPrice: booking.eventSnapshot.ticketPrice,
    },
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    bookedAt: booking.bookedAt,
    status: booking.status,
  };
}

export async function bookEventTickets(
  userId: string,
  rawEventId: string,
  payload: unknown
): Promise<BookTicketsResult> {
  const eventId = validateEventId(rawEventId);
  const { tickets } = validateBookTicketsInput(payload);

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
        const existingEvent = await Event.findById(eventId).session(session);
        if (!existingEvent) {
          throw new NotFoundError('Event not found.');
        }
        if (existingEvent.dateTime <= now) {
          throw new BadRequestError('Cannot book tickets for a past or started event.');
        }
        throw new ConflictError('Not enough seats available.');
      }

      const totalPrice = Math.round(updatedEvent.ticketPrice * tickets * 100) / 100;

      const [createdBooking] = await Booking.create(
        [
          {
            user: userId,
            event: updatedEvent._id,
            eventSnapshot: {
              eventCode: updatedEvent.eventCode,
              name: updatedEvent.name,
              venue: updatedEvent.venue,
              category: updatedEvent.category,
              dateTime: updatedEvent.dateTime,
              ticketPrice: updatedEvent.ticketPrice,
            },
            tickets,
            totalPrice,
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
