import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { BadRequestError } from '../errors/AppError';
import { MAX_POSTER_SIZE_BYTES } from '../utils/posterStorage';

const uploadSinglePoster = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_POSTER_SIZE_BYTES,
    files: 1,
  },
}).single('poster');

export function uploadPosterMiddleware(req: Request, res: Response, next: NextFunction): void {
  uploadSinglePoster(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        next(new BadRequestError('Poster file size must not exceed 5 MB.'));
        return;
      }

      if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
        next(new BadRequestError('Please upload a single poster file under field "poster".'));
        return;
      }

      next(new BadRequestError(error.message));
      return;
    }

    if (
      error instanceof Error &&
      /multipart|boundary|unexpected end of form/i.test(error.message)
    ) {
      next(new BadRequestError('Invalid multipart form-data upload request.'));
      return;
    }

    next(error);
  });
}
