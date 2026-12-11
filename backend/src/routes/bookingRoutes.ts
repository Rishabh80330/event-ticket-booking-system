import { Router } from 'express';
import { getMyBookings } from '../controllers/bookingController';
import { authenticate } from '../middlewares/authMiddleware';

const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/me', getMyBookings);

export default bookingRouter;
