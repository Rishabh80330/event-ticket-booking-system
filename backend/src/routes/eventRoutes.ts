import { Router } from 'express';
import { USER_ROLES } from '../constants/roles';
import { bookEvent } from '../controllers/bookingController';
import {
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent,
} from '../controllers/eventController';
import { authenticate, authorize } from '../middlewares/authMiddleware';

const eventRouter = Router();

eventRouter.use(authenticate);

// Register /search before parameterized /:id routes.
eventRouter.get('/search', searchEvents);
eventRouter.get('/', listEvents);
eventRouter.post('/', authorize(USER_ROLES.ADMIN), createEvent);
eventRouter.put('/:id', authorize(USER_ROLES.ADMIN), updateEvent);
eventRouter.delete('/:id', authorize(USER_ROLES.ADMIN), deleteEvent);
eventRouter.post('/:id/book', bookEvent);

export default eventRouter;
