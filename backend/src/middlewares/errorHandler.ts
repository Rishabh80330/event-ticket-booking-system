import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({ message: 'Invalid JSON request body.' });
    return;
  }

  if (isMongoDuplicateKeyError(err)) {
    res.status(409).json({ message: 'Resource already exists.' });
    return;
  }

  if (err instanceof Error && err.name === 'ValidationError') {
    res.status(400).json({ message: err.message });
    return;
  }

  const safeErrorName = err instanceof Error ? err.name : 'UnknownError';
  console.error(`[ErrorHandler] Unhandled error: ${safeErrorName}`);
  res.status(500).json({ message: 'Internal server error.' });
}
