import cors from 'cors';
import express, { Express, NextFunction, Request, Response } from 'express';
import { createCorsOptions } from './config/cors';
import { errorHandler } from './middlewares/errorHandler';
import authRoutes from './routes/authRoutes';
import bookingRoutes from './routes/bookingRoutes';
import eventRoutes from './routes/eventRoutes';
import { getPosterUploadDirectory } from './utils/posterStorage';

export function createApp(): Express {
  const app = express();

  app.use(cors(createCorsOptions()));
  app.use(express.json());

  app.use('/uploads/posters', (req: Request, res: Response, next: NextFunction) => {
    const staticMiddleware = express.static(getPosterUploadDirectory(), {
      fallthrough: true,
      index: false,
      setHeaders: (staticRes) => {
        staticRes.setHeader('X-Content-Type-Options', 'nosniff');
        staticRes.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        staticRes.setHeader('Cache-Control', 'public, max-age=86400');
      },
    });
    staticMiddleware(req, res, next);
  });
  app.use('/uploads/posters', (_req: Request, res: Response) => {
    res.status(404).json({ message: 'Poster asset not found.' });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'eventease-api',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/bookings', bookingRoutes);

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
