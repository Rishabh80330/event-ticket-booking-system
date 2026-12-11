import cors from 'cors';
import express, { Express } from 'express';
import { createCorsOptions } from './config/cors';
import { errorHandler } from './middlewares/errorHandler';
import authRoutes from './routes/authRoutes';
import bookingRoutes from './routes/bookingRoutes';
import eventRoutes from './routes/eventRoutes';

export function createApp(): Express {
  const app = express();

  app.use(cors(createCorsOptions()));
  app.use(express.json());

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/bookings', bookingRoutes);

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
