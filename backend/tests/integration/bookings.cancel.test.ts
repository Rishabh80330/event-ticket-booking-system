import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../../src/app';
import { BOOKING_STATUS } from '../../src/constants/bookingStatus';
import { USER_ROLES } from '../../src/constants/roles';
import Booking from '../../src/models/Booking';
import Event from '../../src/models/Event';
import User from '../../src/models/User';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/testDb';

function futureDate(daysFromNow: number): Date {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
}

function pastDate(daysAgo: number): Date {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
}

async function createAndLoginUser(
  role: 'user' | 'admin' = USER_ROLES.USER,
  suffix = '1'
): Promise<{ id: string; email: string; token: string }> {
  const email = `${role}.cancel.${suffix}@example.com`;
  const password = 'Password123!';
  let userId = '';

  if (role === USER_ROLES.USER) {
    const regRes = await request(app).post('/api/auth/register').send({
      name: `Cancel User ${suffix}`,
      email,
      password,
    });
    expect(regRes.status).toBe(201);
    userId = regRes.body.user.id as string;
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name: `Cancel Admin ${suffix}`,
      email,
      passwordHash,
      role: USER_ROLES.ADMIN,
    });
    userId = admin._id.toString();
  }

  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  expect(loginRes.status).toBe(200);

  return {
    id: userId,
    email,
    token: loginRes.body.token as string,
  };
}

async function seedEventRecord(overrides?: {
  eventCode?: string;
  dateTime?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
}) {
  return Event.create({
    eventCode: overrides?.eventCode ?? `EVT-CXL-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: 'Cancellation Test Show',
    venue: 'Main Auditorium',
    category: 'theatre',
    dateTime: overrides?.dateTime ?? futureDate(10),
    ticketPrice: overrides?.ticketPrice ?? 60,
    seatsAvailable: overrides?.seatsAvailable ?? 10,
  });
}

describe('Booking Cancellation API (POST /api/bookings/:id/cancel)', () => {
  beforeAll(async () => {
    await connectTestDatabase();
    expect(mongoose.connection.name).toBe('eventease_test');
  }, 20000);

  beforeEach(async () => {
    await clearTestDatabase();
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  }, 15000);

  afterAll(async () => {
    await disconnectTestDatabase();
  }, 15000);

  it('rejects unauthenticated cancellation requests with HTTP 401', async () => {
    const missingBookingId = new mongoose.Types.ObjectId().toString();
    const response = await request(app).post(`/api/bookings/${missingBookingId}/cancel`);

    expect(response.status).toBe(401);
  });

  it('allows the booking owner to cancel before event start, restores seats, and updates booking history', async () => {
    const owner = await createAndLoginUser(USER_ROLES.USER, 'owner');
    const event = await seedEventRecord({ eventCode: 'EVT-CXL-OK', seatsAvailable: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event._id.toString()}/book`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking).toEqual(
      expect.objectContaining({
        id: bookingId,
        status: BOOKING_STATUS.CANCELLED,
        tickets: 3,
      })
    );
    expect(cancelRes.body.seatsAvailable).toBe(10);

    const updatedEvent = await Event.findById(event._id);
    expect(updatedEvent!.seatsAvailable).toBe(10);

    const updatedBooking = await Booking.findById(bookingId);
    expect(updatedBooking!.status).toBe(BOOKING_STATUS.CANCELLED);

    const historyRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.bookings).toHaveLength(1);
    expect(historyRes.body.bookings[0].status).toBe(BOOKING_STATUS.CANCELLED);
  });

  it('forbids another user from cancelling someone else booking with HTTP 403', async () => {
    const owner = await createAndLoginUser(USER_ROLES.USER, 'own403');
    const intruder = await createAndLoginUser(USER_ROLES.USER, 'other403');
    const event = await seedEventRecord({ eventCode: 'EVT-CXL-403', seatsAvailable: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event._id.toString()}/book`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${intruder.token}`);

    expect(cancelRes.status).toBe(403);

    const unchangedEvent = await Event.findById(event._id);
    expect(unchangedEvent!.seatsAvailable).toBe(7);

    const unchangedBooking = await Booking.findById(bookingId);
    expect(unchangedBooking!.status).toBe(BOOKING_STATUS.CONFIRMED);
  });

  it('rejects cancelling an already-cancelled booking and does not restore seats twice', async () => {
    const owner = await createAndLoginUser(USER_ROLES.USER, 'double');
    const event = await seedEventRecord({ eventCode: 'EVT-CXL-DUP', seatsAvailable: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event._id.toString()}/book`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const firstCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(firstCancel.status).toBe(200);
    expect(firstCancel.body.seatsAvailable).toBe(10);

    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(secondCancel.status).toBe(409);

    const finalEvent = await Event.findById(event._id);
    expect(finalEvent!.seatsAvailable).toBe(10);
  });

  it('rejects cancellation after the event start time with HTTP 400', async () => {
    const owner = await createAndLoginUser(USER_ROLES.USER, 'past');
    const startedEvent = await seedEventRecord({
      eventCode: 'EVT-CXL-PAST',
      dateTime: pastDate(1),
      seatsAvailable: 10,
      ticketPrice: 50,
    });

    const booking = await Booking.create({
      user: owner.id,
      event: startedEvent._id,
      eventSnapshot: {
        eventCode: startedEvent.eventCode,
        name: startedEvent.name,
        venue: startedEvent.venue,
        category: startedEvent.category,
        dateTime: startedEvent.dateTime,
        ticketPrice: startedEvent.ticketPrice,
      },
      tickets: 2,
      totalPrice: 100,
      bookedAt: pastDate(2),
      status: BOOKING_STATUS.CONFIRMED,
    });

    const response = await request(app)
      .post(`/api/bookings/${booking._id.toString()}/cancel`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(response.status).toBe(400);

    const unchangedBooking = await Booking.findById(booking._id);
    expect(unchangedBooking!.status).toBe(BOOKING_STATUS.CONFIRMED);

    const unchangedEvent = await Event.findById(startedEvent._id);
    expect(unchangedEvent!.seatsAvailable).toBe(10);
  });

  it('returns HTTP 400 for an invalid booking ID and HTTP 404 for a non-existent booking', async () => {
    const user = await createAndLoginUser(USER_ROLES.USER, 'ids');
    const missingId = new mongoose.Types.ObjectId().toString();

    const invalidIdRes = await request(app)
      .post('/api/bookings/not-a-valid-id/cancel')
      .set('Authorization', `Bearer ${user.token}`);

    const missingRes = await request(app)
      .post(`/api/bookings/${missingId}/cancel`)
      .set('Authorization', `Bearer ${user.token}`);

    expect(invalidIdRes.status).toBe(400);
    expect(missingRes.status).toBe(404);
  });

  it('prevents restoring seats more than once under concurrent cancellation requests', async () => {
    const owner = await createAndLoginUser(USER_ROLES.USER, 'conc');
    const event = await seedEventRecord({ eventCode: 'EVT-CXL-CONC', seatsAvailable: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event._id.toString()}/book`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as string;

    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${owner.token}`)
      )
    );

    const succeeded = responses.filter((res) => res.status === 200);
    const rejected = responses.filter((res) => res.status === 409);

    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(3);

    const finalEvent = await Event.findById(event._id);
    expect(finalEvent!.seatsAvailable).toBe(10);

    const finalBooking = await Booking.findById(bookingId);
    expect(finalBooking!.status).toBe(BOOKING_STATUS.CANCELLED);
  });
});
