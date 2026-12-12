import { Router } from 'express';
import { USER_ROLES } from '../constants/roles';
import { bookEvent } from '../controllers/bookingController';
import {
  addSeats,
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent,
  uploadEventPoster,
} from '../controllers/eventController';
import { authenticate, authorize } from '../middlewares/authMiddleware';
import { uploadPosterMiddleware } from '../middlewares/uploadMiddleware';

const eventRouter = Router();

eventRouter.use(authenticate);

// Register static subpaths (/search, /poster) before parameterized /:id routes.
eventRouter.get('/search', searchEvents);
eventRouter.get('/', listEvents);
eventRouter.post(
  '/poster',
  authorize(USER_ROLES.ADMIN),
  uploadPosterMiddleware,
  uploadEventPoster
);
eventRouter.post('/', authorize(USER_ROLES.ADMIN), createEvent);
eventRouter.put('/:id', authorize(USER_ROLES.ADMIN), updateEvent);
eventRouter.delete('/:id', authorize(USER_ROLES.ADMIN), deleteEvent);
eventRouter.post('/:id/book', bookEvent);
eventRouter.post('/:id/add-seats', authorize(USER_ROLES.ADMIN), addSeats);

export default eventRouter;
