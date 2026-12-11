import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../../src/app';
import { BOOKING_STATUS } from '../../src/constants/bookingStatus';
import { USER_ROLES } from '../../src/constants/roles';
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

async function createAndLoginUser(
  role: 'user' | 'admin',
  suffix = '1'
): Promise<{ id: string; token: string }> {
  const email = `${role}.addseats.${suffix}@example.com`;
  const password = 'Password123!';
  let userId = '';

  if (role === USER_ROLES.USER) {
    const regRes = await request(app).post('/api/auth/register').send({
      name: `AddSeats User ${suffix}`,
      email,
      password,
    });
    expect(regRes.status).toBe(201);
    userId = regRes.body.user.id as string;
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name: `AddSeats Admin ${suffix}`,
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
    token: loginRes.body.token as string,
  };
}

async function seedEventRecord(overrides?: {
  eventCode?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
}) {
  return Event.create({
    eventCode: overrides?.eventCode ?? `EVT-SEATS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: 'Tech Expo 2026',
    venue: 'Convention Center',
    category: 'conference',
    dateTime: futureDate(14),
    ticketPrice: overrides?.ticketPrice ?? 75.5,
    seatsAvailable: overrides?.seatsAvailable ?? 25,
  });
}

describe('Admin Add-Seats API (POST /api/events/:id/add-seats)', () => {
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

  it('rejects unauthenticated requests with HTTP 401', async () => {
    const event = await seedEventRecord({ eventCode: 'EVT-SEATS-401' });

    const response = await request(app)
      .post(`/api/events/${event._id.toString()}/add-seats`)
      .send({ seats: 50 });

    expect(response.status).toBe(401);
  });

  it('forbids normal users from adding seats with HTTP 403', async () => {
    const normalUser = await createAndLoginUser(USER_ROLES.USER, '403');
    const event = await seedEventRecord({ eventCode: 'EVT-SEATS-403', seatsAvailable: 25 });

    const response = await request(app)
      .post(`/api/events/${event._id.toString()}/add-seats`)
      .set('Authorization', `Bearer ${normalUser.token}`)
      .send({ seats: 50 });

    expect(response.status).toBe(403);

    const unchanged = await Event.findById(event._id);
    expect(unchanged!.seatsAvailable).toBe(25);
  });

  it('allows an admin to add seats and preserves all other event details and ticket price', async () => {
    const admin = await createAndLoginUser(USER_ROLES.ADMIN, 'ok');
    const event = await seedEventRecord({
      eventCode: 'EVT-SEATS-OK',
      ticketPrice: 75.5,
      seatsAvailable: 25,
    });

    const response = await request(app)
      .post(`/api/events/${event._id.toString()}/add-seats`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.event).toEqual(
      expect.objectContaining({
        id: event._id.toString(),
        eventCode: 'EVT-SEATS-OK',
        name: 'Tech Expo 2026',
        venue: 'Convention Center',
        category: 'conference',
        ticketPrice: 75.5,
        seatsAvailable: 75,
      })
    );
    expect(new Date(response.body.event.dateTime).toISOString()).toBe(
      event.dateTime.toISOString()
    );

    const persisted = await Event.findById(event._id);
    expect(persisted!.seatsAvailable).toBe(75);
    expect(persisted!.ticketPrice).toBe(75.5);
  });

  it('rejects missing, zero, negative, decimal, string, and null seat quantities with HTTP 400', async () => {
    const admin = await createAndLoginUser(USER_ROLES.ADMIN, 'badqty');
    const event = await seedEventRecord({ eventCode: 'EVT-SEATS-BAD', seatsAvailable: 20 });
    const eventId = event._id.toString();

    const invalidPayloads = [
      {},
      { seats: 0 },
      { seats: -10 },
      { seats: 5.5 },
      { seats: '20' },
      { seats: null },
    ];

    for (const payload of invalidPayloads) {
      const response = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send(payload);

      expect(response.status).toBe(400);
      expect(typeof response.body.message).toBe('string');
    }

    const unchanged = await Event.findById(event._id);
    expect(unchanged!.seatsAvailable).toBe(20);
  });

  it('returns HTTP 400 for an invalid event ID and HTTP 404 for a non-existent event', async () => {
    const admin = await createAndLoginUser(USER_ROLES.ADMIN, 'ids');
    const missingId = new mongoose.Types.ObjectId().toString();

    const invalidIdRes = await request(app)
      .post('/api/events/not-a-valid-id/add-seats')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ seats: 10 });

    const missingRes = await request(app)
      .post(`/api/events/${missingId}/add-seats`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ seats: 10 });

    expect(invalidIdRes.status).toBe(400);
    expect(missingRes.status).toBe(404);
  });

  it('preserves existing bookings and seat counts accurately when adding seats after bookings', async () => {
    const admin = await createAndLoginUser(USER_ROLES.ADMIN, 'preserve');
    const user = await createAndLoginUser(USER_ROLES.USER, 'preserve');
    const event = await seedEventRecord({
      eventCode: 'EVT-SEATS-BK',
      ticketPrice: 40,
      seatsAvailable: 10,
    });

    const bookRes = await request(app)
      .post(`/api/events/${event._id.toString()}/book`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.seatsAvailable).toBe(7);

    const addSeatsRes = await request(app)
      .post(`/api/events/${event._id.toString()}/add-seats`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ seats: 15 });

    expect(addSeatsRes.status).toBe(200);
    expect(addSeatsRes.body.event.seatsAvailable).toBe(22);

    const historyRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${user.token}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.bookings).toHaveLength(1);
    expect(historyRes.body.bookings[0]).toEqual(
      expect.objectContaining({
        id: bookRes.body.booking.id,
        tickets: 3,
        totalPrice: 120,
        status: BOOKING_STATUS.CONFIRMED,
      })
    );
  });
});
