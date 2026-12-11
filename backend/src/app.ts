import cors from 'cors';
import express, { Express } from 'express';
import { errorHandler } from './middlewares/errorHandler';
import authRoutes from './routes/authRoutes';

export function createApp(): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.use('/api/auth', authRoutes);

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
