import { Request, Response } from 'express';
import { registerUser } from '../services/authService';
import { asyncHandler } from '../utils/asyncHandler';

export const register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = await registerUser(req.body);
  res.status(201).json({ user });
});
