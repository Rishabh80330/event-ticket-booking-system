import mongoose from 'mongoose';
import { ConflictError, NotFoundError } from '../errors/AppError';
import Event, { IEvent } from '../models/Event';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import {
  validateCreateEventInput,
  validateEventId,
  validateEventSearchQuery,
  validateUpdateEventInput,
} from '../validators/eventValidator';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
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
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createEvent(payload: unknown): Promise<EventDto> {
  const input = validateCreateEventInput(payload);

  const duplicateExists = await Event.exists({ eventCode: input.eventCode });
  if (duplicateExists) {
    throw new ConflictError('An event with this event code already exists.');
  }

  try {
    const created = await Event.create(input);
    return toEventDto(created);
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      throw new ConflictError('An event with this event code already exists.');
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
  const now = new Date();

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
    const duplicateExists = await Event.exists({
      eventCode: updates.eventCode,
      _id: { $ne: existing._id },
    });
    if (duplicateExists) {
      throw new ConflictError('An event with this event code already exists.');
    }
  }

  try {
    const updated = await Event.findByIdAndUpdate(
      eventId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updated) {
      throw new NotFoundError('Event not found.');
    }

    return toEventDto(updated);
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      throw new ConflictError('An event with this event code already exists.');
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
  if (existing.dateTime > new Date() && mongoose.connection.db) {
    const confirmedUpcomingBookings = await mongoose.connection.db
      .collection('bookings')
      .countDocuments({ event: existing._id, status: 'confirmed' });

    if (confirmedUpcomingBookings > 0) {
      throw new ConflictError('Cannot delete an event with confirmed upcoming bookings.');
    }
  }

  await Event.findByIdAndDelete(eventId);
}
