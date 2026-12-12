import mongoose from 'mongoose';
import { BOOKING_STATUS } from '../constants/bookingStatus';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import Booking from '../models/Booking';
import Event, { IEvent } from '../models/Event';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { deletePosterFileByUrl, savePosterBuffer } from '../utils/posterStorage';
import {
  EventSearchFilters,
  validateAddSeatsInput,
  validateCreateEventInput,
  validateEventId,
  validateEventSearchQuery,
  validateUpdateEventInput,
} from '../validators/eventValidator';

const DUPLICATE_EVENT_CODE_MESSAGE = 'An event with this event code already exists.';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  posterUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function toEventDto(event: IEvent): EventDto {
  return {
    id: event._id.toString(),
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: event.ticketPrice,
    seatsAvailable: event.seatsAvailable,
    posterUrl: event.posterUrl ?? null,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function ensureUniqueEventCode(
  eventCode: string,
  excludeEventId?: mongoose.Types.ObjectId
): Promise<void> {
  const query = excludeEventId
    ? { eventCode, _id: { $ne: excludeEventId } }
    : { eventCode };

  const duplicateExists = await Event.exists(query);
  if (duplicateExists) {
    throw new ConflictError(DUPLICATE_EVENT_CODE_MESSAGE);
  }
}

function buildSearchQuery(filters: EventSearchFilters, now: Date): Record<string, unknown> {
  // Always keep upcoming-only boundary (dateTime > now) even if startDate is in the past.
  const dateFilter: Record<string, Date> = { $gt: now };
  if (filters.startDate && filters.startDate > now) {
    delete dateFilter.$gt;
    dateFilter.$gte = filters.startDate;
  }
  if (filters.endDate) {
    dateFilter.$lte = filters.endDate;
  }

  const mongoQuery: Record<string, unknown> = {
    dateTime: dateFilter,
  };

  if (filters.name) {
    mongoQuery.name = { $regex: escapeRegex(filters.name), $options: 'i' };
  }
  if (filters.venue) {
    mongoQuery.venue = { $regex: escapeRegex(filters.venue), $options: 'i' };
  }
  if (filters.category) {
    mongoQuery.category = filters.category;
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const priceFilter: Record<string, number> = {};
    if (filters.minPrice !== undefined) {
      priceFilter.$gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      priceFilter.$lte = filters.maxPrice;
    }
    mongoQuery.ticketPrice = priceFilter;
  }

  return mongoQuery;
}

async function deletePosterFileIfUnused(
  posterUrl: string | null | undefined,
  excludeEventId?: mongoose.Types.ObjectId
): Promise<void> {
  if (!posterUrl) {
    return;
  }

  const [stillReferencedByEvent, stillReferencedByBooking] = await Promise.all([
    Event.exists({
      posterUrl,
      ...(excludeEventId ? { _id: { $ne: excludeEventId } } : {}),
    }),
    Booking.exists({
      'eventSnapshot.posterUrl': posterUrl,
    }),
  ]);

  if (!stillReferencedByEvent && !stillReferencedByBooking) {
    try {
      await deletePosterFileByUrl(posterUrl);
    } catch (error) {
      const safeErrorName = error instanceof Error ? error.name : 'UnknownError';
      console.error(`[PosterCleanup] Failed to delete unused poster asset: ${safeErrorName}`);
    }
  }
}

export async function uploadPoster(file?: Express.Multer.File): Promise<{ posterUrl: string }> {
  if (!file) {
    throw new BadRequestError('Poster image file is required.');
  }

  const posterUrl = await savePosterBuffer(file.buffer);
  return { posterUrl };
}

export async function createEvent(payload: unknown): Promise<EventDto> {
  const input = validateCreateEventInput(payload);
  await ensureUniqueEventCode(input.eventCode);

  try {
    const created = await Event.create(input);
    return toEventDto(created);
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      throw new ConflictError(DUPLICATE_EVENT_CODE_MESSAGE);
    }
    throw error;
  }
}

export async function listUpcomingEvents(): Promise<EventDto[]> {
  const events = await Event.find({ dateTime: { $gt: new Date() } }).sort({ dateTime: 1 });
  return events.map(toEventDto);
}

export async function searchUpcomingEvents(query: Record<string, unknown>): Promise<EventDto[]> {
  const filters = validateEventSearchQuery(query);
  const mongoQuery = buildSearchQuery(filters, new Date());

  const events = await Event.find(mongoQuery).sort({ dateTime: 1 });
  return events.map(toEventDto);
}

export async function updateEvent(id: string, payload: unknown): Promise<EventDto> {
  const eventId = validateEventId(id);
  const updates = validateUpdateEventInput(payload);

  const existing = await Event.findById(eventId);
  if (!existing) {
    throw new NotFoundError('Event not found.');
  }

  if (updates.eventCode) {
    await ensureUniqueEventCode(updates.eventCode, existing._id);
  }

  const previousPosterUrl = existing.posterUrl ?? null;

  try {
    const updated = await Event.findByIdAndUpdate(
      eventId,
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );

    if (!updated) {
      throw new NotFoundError('Event not found.');
    }

    if (
      updates.posterUrl !== undefined &&
      previousPosterUrl &&
      previousPosterUrl !== (updated.posterUrl ?? null)
    ) {
      await deletePosterFileIfUnused(previousPosterUrl, updated._id);
    }

    return toEventDto(updated);
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      throw new ConflictError(DUPLICATE_EVENT_CODE_MESSAGE);
    }
    throw error;
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const eventId = validateEventId(id);

  const existing = await Event.findById(eventId);
  if (!existing) {
    throw new NotFoundError('Event not found.');
  }

  // Enforce Decision A: block deletion if confirmed upcoming bookings exist.
  if (existing.dateTime > new Date()) {
    const confirmedUpcomingBookings = await Booking.countDocuments({
      event: existing._id,
      status: BOOKING_STATUS.CONFIRMED,
    });

    if (confirmedUpcomingBookings > 0) {
      throw new ConflictError('Cannot delete an event with confirmed upcoming bookings.');
    }
  }

  const deleted = await Event.findByIdAndDelete(eventId);
  if (!deleted) {
    throw new NotFoundError('Event not found.');
  }

  await deletePosterFileIfUnused(existing.posterUrl, existing._id);
}

export async function addSeatsToEvent(rawEventId: string, payload: unknown): Promise<EventDto> {
  const eventId = validateEventId(rawEventId);
  const { seats } = validateAddSeatsInput(payload);

  const updated = await Event.findByIdAndUpdate(
    eventId,
    { $inc: { seatsAvailable: seats } },
    { returnDocument: 'after', runValidators: true }
  );

  if (!updated) {
    throw new NotFoundError('Event not found.');
  }

  return toEventDto(updated);
}
