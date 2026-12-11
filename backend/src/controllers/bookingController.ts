import { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import { bookEventTickets, getUserBookings } from '../services/bookingService';
import { asyncHandler } from '../utils/asyncHandler';

export const bookEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.');
  }

  const result = await bookEventTickets(req.user.id, req.params.id, req.body);
  res.status(201).json(result);
});

export const getMyBookings = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.');
  }

  const bookings = await getUserBookings(req.user.id);
  res.status(200).json({ bookings });
});
