import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../../src/app';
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

function pastDate(daysAgo: number): Date {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
}

async function createAndLoginUser(
  role: 'user' | 'admin' = USER_ROLES.USER,
  suffix = '1'
): Promise<{ id: string; email: string; token: string }> {
  const email = `${role}.booking.${suffix}@example.com`;
  const password = 'Password123!';
  let userId = '';

  if (role === USER_ROLES.USER) {
    const regRes = await request(app).post('/api/auth/register').send({
      name: `Booking User ${suffix}`,
      email,
      password,
    });
    expect(regRes.status).toBe(201);
    userId = regRes.body.user.id as string;
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name: `Booking Admin ${suffix}`,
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
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
}) {
  return Event.create({
    eventCode: overrides?.eventCode ?? `EVT-BK-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: overrides?.name ?? 'Symphony Night',
    venue: overrides?.venue ?? 'Grand Theatre',
    category: overrides?.category ?? 'concert',
    dateTime: overrides?.dateTime ?? futureDate(10),
    ticketPrice: overrides?.ticketPrice ?? 50,
    seatsAvailable: overrides?.seatsAvailable ?? 20,
  });
}

describe('Booking API (POST /api/events/:id/book & GET /api/bookings/me)', () => {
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

  describe('Authentication', () => {
    it('rejects unauthenticated requests to book tickets or view bookings with HTTP 401', async () => {
      const event = await seedEventRecord({ eventCode: 'EVT-BK-AUTH' });

      const bookRes = await request(app)
        .post(`/api/events/${event._id.toString()}/book`)
        .send({ tickets: 2 });
      const historyRes = await request(app).get('/api/bookings/me');

      expect(bookRes.status).toBe(401);
      expect(historyRes.status).toBe(401);
    });
  });

  describe('Successful booking and booking history', () => {
    it('books tickets, decrements seatsAvailable, stores totalPrice snapshot, and returns history via /api/bookings/me', async () => {
      const user = await createAndLoginUser(USER_ROLES.USER, 'happy');
      const event = await seedEventRecord({
        eventCode: 'EVT-BK-OK',
        name: 'Indie Rock Fest',
        venue: 'City Dome',
        category: 'concert',
        ticketPrice: 45.5,
        seatsAvailable: 10,
      });

      const beforeBookingTime = Date.now();
      const bookRes = await request(app)
        .post(`/api/events/${event._id.toString()}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.seatsAvailable).toBe(7);
      expect(bookRes.body.booking).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          user: user.id,
          event: event._id.toString(),
          tickets: 3,
          totalPrice: 136.5,
          status: 'confirmed',
          eventSnapshot: expect.objectContaining({
            eventCode: 'EVT-BK-OK',
            name: 'Indie Rock Fest',
            venue: 'City Dome',
            category: 'concert',
            ticketPrice: 45.5,
          }),
        })
      );
      expect(typeof bookRes.body.booking.bookedAt).toBe('string');
      expect(new Date(bookRes.body.booking.bookedAt).getTime()).toBeGreaterThanOrEqual(
        beforeBookingTime - 5000
      );

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent).not.toBeNull();
      expect(updatedEvent!.seatsAvailable).toBe(7);

      const historyRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user.token}`);

      expect(historyRes.status).toBe(200);
      expect(Array.isArray(historyRes.body.bookings)).toBe(true);
      expect(historyRes.body.bookings).toHaveLength(1);
      expect(historyRes.body.bookings[0]).toEqual(
        expect.objectContaining({
          id: bookRes.body.booking.id,
          user: user.id,
          event: event._id.toString(),
          tickets: 3,
          totalPrice: 136.5,
          status: 'confirmed',
        })
      );
    });
  });

  describe('Ticket quantity validation', () => {
    it('rejects missing, zero, negative, decimal, and non-numeric ticket counts with HTTP 400 without mutating seats or creating bookings', async () => {
      const user = await createAndLoginUser(USER_ROLES.USER, 'qty');
      const event = await seedEventRecord({
        eventCode: 'EVT-BK-QTY',
        seatsAvailable: 12,
      });
      const eventId = event._id.toString();

      const invalidPayloads = [
        {},
        { tickets: 0 },
        { tickets: -2 },
        { tickets: 1.5 },
        { tickets: '2' },
        { tickets: null },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${user.token}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(typeof res.body.message).toBe('string');
      }

      const unchangedEvent = await Event.findById(event._id);
      expect(unchangedEvent!.seatsAvailable).toBe(12);

      const bookingsCount = await mongoose.connection.db!.collection('bookings').countDocuments();
      expect(bookingsCount).toBe(0);
    });

    it('rejects booking more tickets than seatsAvailable with HTTP 409 without mutating seats or creating a booking', async () => {
      const user = await createAndLoginUser(USER_ROLES.USER, 'over');
      const event = await seedEventRecord({
        eventCode: 'EVT-BK-OVER',
        seatsAvailable: 3,
      });

      const response = await request(app)
        .post(`/api/events/${event._id.toString()}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 4 });

      expect(response.status).toBe(409);
      expect(typeof response.body.message).toBe('string');

      const unchangedEvent = await Event.findById(event._id);
      expect(unchangedEvent!.seatsAvailable).toBe(3);

      const bookingsCount = await mongoose.connection.db!.collection('bookings').countDocuments();
      expect(bookingsCount).toBe(0);
    });
  });

  describe('Event validation', () => {
    it('returns HTTP 400 for an invalid event ID and HTTP 404 for a nonexistent event without creating bookings', async () => {
      const user = await createAndLoginUser(USER_ROLES.USER, 'evtid');
      const missingId = new mongoose.Types.ObjectId().toString();

      const invalidIdRes = await request(app)
        .post('/api/events/not-a-valid-object-id/book')
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 1 });

      const missingRes = await request(app)
        .post(`/api/events/${missingId}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 1 });

      expect(invalidIdRes.status).toBe(400);
      expect(missingRes.status).toBe(404);

      const bookingsCount = await mongoose.connection.db!.collection('bookings').countDocuments();
      expect(bookingsCount).toBe(0);
    });

    it('rejects booking a past event with HTTP 400 without creating a booking', async () => {
      const user = await createAndLoginUser(USER_ROLES.USER, 'past');
      const pastEvent = await seedEventRecord({
        eventCode: 'EVT-BK-PAST',
        dateTime: pastDate(1),
        seatsAvailable: 15,
      });

      const response = await request(app)
        .post(`/api/events/${pastEvent._id.toString()}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(400);
      expect(typeof response.body.message).toBe('string');

      const unchanged = await Event.findById(pastEvent._id);
      expect(unchanged!.seatsAvailable).toBe(15);

      const bookingsCount = await mongoose.connection.db!.collection('bookings').countDocuments();
      expect(bookingsCount).toBe(0);
    });

    it('rejects booking a sold-out event with HTTP 409 without creating a booking', async () => {
      const user = await createAndLoginUser(USER_ROLES.USER, 'soldout');
      const soldOutEvent = await seedEventRecord({
        eventCode: 'EVT-BK-SOLDOUT',
        seatsAvailable: 0,
      });

      const response = await request(app)
        .post(`/api/events/${soldOutEvent._id.toString()}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(409);
      expect(typeof response.body.message).toBe('string');

      const unchanged = await Event.findById(soldOutEvent._id);
      expect(unchanged!.seatsAvailable).toBe(0);

      const bookingsCount = await mongoose.connection.db!.collection('bookings').countDocuments();
      expect(bookingsCount).toBe(0);
    });
  });

  describe('Booking price snapshot', () => {
    it('keeps the original totalPrice snapshot when the event ticketPrice changes later', async () => {
      const admin = await createAndLoginUser(USER_ROLES.ADMIN, 'priceadm');
      const user = await createAndLoginUser(USER_ROLES.USER, 'priceusr');
      const event = await seedEventRecord({
        eventCode: 'EVT-BK-PRICE',
        ticketPrice: 50,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event._id.toString()}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 2 });
      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking.totalPrice).toBe(100);

      const updatePriceRes = await request(app)
        .put(`/api/events/${event._id.toString()}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ ticketPrice: 120 });
      expect(updatePriceRes.status).toBe(200);

      const historyRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user.token}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.bookings).toHaveLength(1);
      expect(historyRes.body.bookings[0].totalPrice).toBe(100);
      expect(historyRes.body.bookings[0].eventSnapshot.ticketPrice).toBe(50);
    });
  });

  describe('User data isolation and response sanitization', () => {
    it('returns only the logged-in user bookings and never exposes password hashes or sensitive user data', async () => {
      const userA = await createAndLoginUser(USER_ROLES.USER, 'isoa');
      const userB = await createAndLoginUser(USER_ROLES.USER, 'isob');
      const event = await seedEventRecord({
        eventCode: 'EVT-BK-ISO',
        seatsAvailable: 20,
      });

      const bookARes = await request(app)
        .post(`/api/events/${event._id.toString()}/book`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ tickets: 2 });
      expect(bookARes.status).toBe(201);

      const bookBRes = await request(app)
        .post(`/api/events/${event._id.toString()}/book`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ tickets: 4 });
      expect(bookBRes.status).toBe(201);

      const historyA = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userA.token}`);
      expect(historyA.status).toBe(200);
      expect(historyA.body.bookings).toHaveLength(1);
      expect(historyA.body.bookings[0].user).toBe(userA.id);
      expect(historyA.body.bookings[0].tickets).toBe(2);

      const historyB = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userB.token}`);
      expect(historyB.status).toBe(200);
      expect(historyB.body.bookings).toHaveLength(1);
      expect(historyB.body.bookings[0].user).toBe(userB.id);
      expect(historyB.body.bookings[0].tickets).toBe(4);

      const serializedA = JSON.stringify(historyA.body);
      expect(serializedA).not.toContain('passwordHash');
      expect(serializedA).not.toContain('Password123!');
      expect(serializedA).not.toContain(userB.email);
      expect(serializedA).not.toContain(userB.id);
    });
  });

  describe('Concurrent booking safety', () => {
    it('prevents overselling when simultaneous booking requests compete for limited seats', async () => {
      const users = await Promise.all([
        createAndLoginUser(USER_ROLES.USER, 'conc1'),
        createAndLoginUser(USER_ROLES.USER, 'conc2'),
        createAndLoginUser(USER_ROLES.USER, 'conc3'),
        createAndLoginUser(USER_ROLES.USER, 'conc4'),
        createAndLoginUser(USER_ROLES.USER, 'conc5'),
      ]);

      const initialCapacity = 5;
      const ticketsPerRequest = 2;
      const event = await seedEventRecord({
        eventCode: 'EVT-BK-CONC',
        seatsAvailable: initialCapacity,
        ticketPrice: 30,
      });

      const responses = await Promise.all(
        users.map((u) =>
          request(app)
            .post(`/api/events/${event._id.toString()}/book`)
            .set('Authorization', `Bearer ${u.token}`)
            .send({ tickets: ticketsPerRequest })
        )
      );

      const succeeded = responses.filter((res) => res.status === 201);
      const rejected = responses.filter((res) => res.status === 409);

      expect(succeeded).toHaveLength(2);
      expect(rejected).toHaveLength(3);

      const finalEvent = await Event.findById(event._id);
      expect(finalEvent).not.toBeNull();
      expect(finalEvent!.seatsAvailable).toBeGreaterThanOrEqual(0);
      expect(finalEvent!.seatsAvailable).toBe(1);

      const confirmedBookings = await mongoose.connection
        .db!.collection('bookings')
        .find({ event: event._id, status: 'confirmed' })
        .toArray();

      expect(confirmedBookings).toHaveLength(2);
      const totalConfirmedTickets = confirmedBookings.reduce(
        (sum, b) => sum + (b.tickets as number),
        0
      );
      expect(totalConfirmedTickets).toBe(4);
      expect(totalConfirmedTickets).toBeLessThanOrEqual(initialCapacity);
    });
  });
});
