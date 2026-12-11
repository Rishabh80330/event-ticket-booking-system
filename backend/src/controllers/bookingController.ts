import { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import {
  bookEventTickets,
  cancelUserBooking,
  getUserBookings,
} from '../services/bookingService';
import { asyncHandler } from '../utils/asyncHandler';

function requireAuthenticatedUserId(req: Request): string {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.');
  }
  return req.user.id;
}

export const bookEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const userId = requireAuthenticatedUserId(req);
  const result = await bookEventTickets(userId, req.params.id, req.body);
  res.status(201).json(result);
});

export const getMyBookings = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const userId = requireAuthenticatedUserId(req);
  const bookings = await getUserBookings(userId);
  res.status(200).json({ bookings });
});

export const cancelBooking = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const userId = requireAuthenticatedUserId(req);
  const result = await cancelUserBooking(userId, req.params.id);
  res.status(200).json(result);
});
