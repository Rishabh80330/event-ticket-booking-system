import { NextFunction, Request, RequestHandler, Response } from 'express';
import mongoose from 'mongoose';
import { UserRole } from '../constants/roles';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import User from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { verifyAccessToken } from '../utils/jwt';

function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) {
    throw new UnauthorizedError('Authentication required.');
  }

  const [scheme, token, ...rest] = authorizationHeader.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token || rest.length > 0) {
    throw new UnauthorizedError('Invalid authentication header.');
  }

  return token;
}

/**
 * Verifies the Bearer JWT and loads the current persisted user from MongoDB
 * so authorization decisions always reflect current DB role state.
 */
export const authenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const token = extractBearerToken(req.headers.authorization);

    let claims;
    try {
      claims = verifyAccessToken(token);
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token.');
    }

    if (!mongoose.Types.ObjectId.isValid(claims.sub)) {
      throw new UnauthorizedError('Invalid or expired authentication token.');
    }

    const user = await User.findById(claims.sub);
    if (!user) {
      throw new UnauthorizedError('Authentication required.');
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };

    next();
  }
);

/**
 * Enforces role-based authorization on protected routes using the verified req.user.role.
 */
export function authorize(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('You do not have permission to perform this action.'));
      return;
    }

    next();
  };
}
