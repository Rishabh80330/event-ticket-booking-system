import { Request, Response } from 'express';
import {
  addSeatsToEvent,
  createEvent as createEventService,
  deleteEvent as deleteEventService,
  listUpcomingEvents,
  searchUpcomingEvents,
  updateEvent as updateEventService,
  uploadPoster as uploadPosterService,
} from '../services/eventService';
import { asyncHandler } from '../utils/asyncHandler';

export const uploadEventPoster = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const result = await uploadPosterService(req.file);
  res.status(201).json(result);
});

export const createEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await createEventService(req.body);
  res.status(201).json({ event });
});

export const listEvents = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const events = await listUpcomingEvents();
  res.status(200).json({ events });
});

export const searchEvents = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const events = await searchUpcomingEvents(req.query as Record<string, unknown>);
  res.status(200).json({ events });
});

export const updateEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await updateEventService(req.params.id, req.body);
  res.status(200).json({ event });
});

export const deleteEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  await deleteEventService(req.params.id);
  res.status(200).json({ message: 'Event deleted successfully.' });
});

export const addSeats = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await addSeatsToEvent(req.params.id, req.body);
  res.status(200).json({ event });
});
