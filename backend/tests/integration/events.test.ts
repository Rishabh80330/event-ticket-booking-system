import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../../src/app';
import { USER_ROLES } from '../../src/constants/roles';
import User from '../../src/models/User';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/testDb';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

async function createUserAndLogin(role: 'user' | 'admin', suffix = '1'): Promise<string> {
  const email = `${role}${suffix}@example.com`;
  const password = 'Password123!';

  if (role === USER_ROLES.USER) {
    const regRes = await request(app).post('/api/auth/register').send({
      name: `Test User ${suffix}`,
      email,
      password,
    });
    expect(regRes.status).toBe(201);
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    await User.create({
      name: `Test Admin ${suffix}`,
      email,
      passwordHash,
      role: USER_ROLES.ADMIN,
    });
  }

  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  expect(loginRes.status).toBe(200);
  expect(typeof loginRes.body.token).toBe('string');

  return loginRes.body.token as string;
}

interface SeedEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

async function seedEvent(input: SeedEventInput): Promise<string> {
  const now = new Date();
  const result = await mongoose.connection.db!.collection('events').insertOne({
    eventCode: input.eventCode.trim().toUpperCase(),
    name: input.name,
    venue: input.venue,
    category: input.category.trim().toLowerCase(),
    dateTime: input.dateTime,
    ticketPrice: input.ticketPrice,
    seatsAvailable: input.seatsAvailable,
    createdAt: now,
    updatedAt: now,
  });
  return result.insertedId.toString();
}

describe('Event Management API (/api/events)', () => {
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

  describe('Authentication and authorization', () => {
    it('rejects unauthenticated requests to all event endpoints with HTTP 401', async () => {
      const eventId = await seedEvent({
        eventCode: 'EVT-AUTH-1',
        name: 'Auth Guard Event',
        venue: 'Main Hall',
        category: 'concert',
        dateTime: new Date(futureIso(5)),
        ticketPrice: 50,
        seatsAvailable: 100,
      });

      const createRes = await request(app).post('/api/events').send({
        eventCode: 'EVT-UNAUTH',
        name: 'Unauth Event',
        venue: 'Hall A',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 40,
        seatsAvailable: 25,
      });
      const listRes = await request(app).get('/api/events');
      const searchRes = await request(app).get('/api/events/search?name=Auth');
      const updateRes = await request(app).put(`/api/events/${eventId}`).send({ name: 'Hacked' });
      const deleteRes = await request(app).delete(`/api/events/${eventId}`);

      expect(createRes.status).toBe(401);
      expect(listRes.status).toBe(401);
      expect(searchRes.status).toBe(401);
      expect(updateRes.status).toBe(401);
      expect(deleteRes.status).toBe(401);
    });

    it('forbids regular authenticated users from creating, updating, or deleting events with HTTP 403', async () => {
      const userToken = await createUserAndLogin(USER_ROLES.USER);
      const eventId = await seedEvent({
        eventCode: 'EVT-RBAC-1',
        name: 'Protected Concert',
        venue: 'City Arena',
        category: 'concert',
        dateTime: new Date(futureIso(7)),
        ticketPrice: 75,
        seatsAvailable: 120,
      });

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-USER-ATTEMPT',
          name: 'User Attempt',
          venue: 'Club',
          category: 'concert',
          dateTime: futureIso(10),
          ticketPrice: 20,
          seatsAvailable: 30,
        });

      const updateRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'User Edited' });

      const deleteRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(createRes.status).toBe(403);
      expect(updateRes.status).toBe(403);
      expect(deleteRes.status).toBe(403);

      const eventsCount = await mongoose.connection.db!.collection('events').countDocuments();
      expect(eventsCount).toBe(1);
    });
  });

  describe('POST /api/events', () => {
    it('allows an admin to create a valid event and returns HTTP 201', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);
      const eventDate = futureIso(14);

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'evt-2026-01',
          name: 'Neon Horizon Concert',
          venue: 'Grand Arena',
          category: 'Concert',
          dateTime: eventDate,
          ticketPrice: 99.5,
          seatsAvailable: 250,
        });

      expect(response.status).toBe(201);
      expect(response.body.event).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          eventCode: 'EVT-2026-01',
          name: 'Neon Horizon Concert',
          venue: 'Grand Arena',
          category: 'concert',
          ticketPrice: 99.5,
          seatsAvailable: 250,
        })
      );
      expect(new Date(response.body.event.dateTime).toISOString()).toBe(eventDate);

      const stored = await mongoose.connection
        .db!.collection('events')
        .findOne({ eventCode: 'EVT-2026-01' });
      expect(stored).not.toBeNull();
    });

    it('rejects event creation when required fields are missing with HTTP 400', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-INCOMPLETE',
          name: 'Incomplete Event',
        });

      expect(response.status).toBe(400);
      expect(typeof response.body.message).toBe('string');
    });

    it('rejects invalid event date/time with HTTP 400', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BADDATE',
          name: 'Bad Date Event',
          venue: 'Hall B',
          category: 'conference',
          dateTime: 'not-a-valid-iso-date',
          ticketPrice: 50,
          seatsAvailable: 100,
        });

      expect(response.status).toBe(400);
      expect(typeof response.body.message).toBe('string');
    });

    it('rejects creating a past event with HTTP 400', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-PAST',
          name: 'Yesterday Show',
          venue: 'Old Theatre',
          category: 'theatre',
          dateTime: pastIso(1),
          ticketPrice: 40,
          seatsAvailable: 80,
        });

      expect(response.status).toBe(400);
      expect(typeof response.body.message).toBe('string');
    });

    it('rejects negative ticket price with HTTP 400', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-NEGPRICE',
          name: 'Negative Price Event',
          venue: 'Stadium',
          category: 'sports',
          dateTime: futureIso(5),
          ticketPrice: -10,
          seatsAvailable: 100,
        });

      expect(response.status).toBe(400);
      expect(typeof response.body.message).toBe('string');
    });

    it('rejects negative or non-integer seatsAvailable with HTTP 400', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);

      const negativeSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-NEGSEATS',
          name: 'Negative Seats',
          venue: 'Hall C',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 30,
          seatsAvailable: -5,
        });

      const fractionalSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-FLOATSEATS',
          name: 'Float Seats',
          venue: 'Hall C',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 30,
          seatsAvailable: 10.5,
        });

      expect(negativeSeatsRes.status).toBe(400);
      expect(fractionalSeatsRes.status).toBe(400);
    });

    it('rejects duplicate event codes case-insensitively with HTTP 409', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);
      await seedEvent({
        eventCode: 'EVT-DUP-1',
        name: 'Existing Event',
        venue: 'Main Stage',
        category: 'concert',
        dateTime: new Date(futureIso(8)),
        ticketPrice: 60,
        seatsAvailable: 150,
      });

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '  evt-dup-1 ',
          name: 'Duplicate Event',
          venue: 'Side Stage',
          category: 'concert',
          dateTime: futureIso(10),
          ticketPrice: 70,
          seatsAvailable: 90,
        });

      expect(response.status).toBe(409);
      expect(typeof response.body.message).toBe('string');
    });

    it('prevents a regular user from creating an event and persists nothing', async () => {
      const userToken = await createUserAndLogin(USER_ROLES.USER);

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-REG-USER',
          name: 'Unauthorized Event',
          venue: 'Small Room',
          category: 'theatre',
          dateTime: futureIso(4),
          ticketPrice: 25,
          seatsAvailable: 40,
        });

      expect(response.status).toBe(403);
      const count = await mongoose.connection.db!.collection('events').countDocuments();
      expect(count).toBe(0);
    });
  });

  describe('GET /api/events and GET /api/events/search', () => {
    it('lists upcoming events sorted chronologically and excludes past events', async () => {
      const userToken = await createUserAndLogin(USER_ROLES.USER);

      await seedEvent({
        eventCode: 'EVT-PAST-1',
        name: 'Past Gala',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: new Date(pastIso(2)),
        ticketPrice: 40,
        seatsAvailable: 50,
      });
      await seedEvent({
        eventCode: 'EVT-UP-LATER',
        name: 'Tech Summit',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: new Date(futureIso(15)),
        ticketPrice: 150,
        seatsAvailable: 300,
      });
      await seedEvent({
        eventCode: 'EVT-UP-SOON',
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: new Date(futureIso(3)),
        ticketPrice: 45,
        seatsAvailable: 80,
      });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.events)).toBe(true);
      expect(response.body.events).toHaveLength(2);
      expect(response.body.events[0].eventCode).toBe('EVT-UP-SOON');
      expect(response.body.events[1].eventCode).toBe('EVT-UP-LATER');
    });

    it('searches upcoming events by name, venue, category, date range, and price range', async () => {
      const userToken = await createUserAndLogin(USER_ROLES.USER);

      await seedEvent({
        eventCode: 'EVT-S-PAST',
        name: 'Rock Past Show',
        venue: 'Madison Arena',
        category: 'concert',
        dateTime: new Date(pastIso(3)),
        ticketPrice: 80,
        seatsAvailable: 100,
      });
      await seedEvent({
        eventCode: 'EVT-S-1',
        name: 'Rock Legends Live',
        venue: 'Madison Square Arena',
        category: 'concert',
        dateTime: new Date(futureIso(5)),
        ticketPrice: 80,
        seatsAvailable: 200,
      });
      await seedEvent({
        eventCode: 'EVT-S-2',
        name: 'Cloud Engineering Conf',
        venue: 'Metro Convention Hall',
        category: 'conference',
        dateTime: new Date(futureIso(20)),
        ticketPrice: 220,
        seatsAvailable: 500,
      });
      await seedEvent({
        eventCode: 'EVT-S-3',
        name: 'Championship Finals',
        venue: 'National Stadium',
        category: 'sports',
        dateTime: new Date(futureIso(10)),
        ticketPrice: 120,
        seatsAvailable: 400,
      });

      const byName = await request(app)
        .get('/api/events/search')
        .query({ name: 'rock' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('EVT-S-1');

      const byVenue = await request(app)
        .get('/api/events/search')
        .query({ venue: 'convention' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('EVT-S-2');

      const byCategory = await request(app)
        .get('/api/events/search')
        .query({ category: 'SPORTS' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('EVT-S-3');

      const byDateRange = await request(app)
        .get('/api/events/search')
        .query({ startDate: futureIso(8), endDate: futureIso(12) })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.events).toHaveLength(1);
      expect(byDateRange.body.events[0].eventCode).toBe('EVT-S-3');

      const byPriceRange = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '70', maxPrice: '130' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPriceRange.status).toBe(200);
      expect(byPriceRange.body.events).toHaveLength(2);
      expect(byPriceRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'EVT-S-1',
        'EVT-S-3',
      ]);
    });

    it('rejects invalid search filter values with HTTP 400', async () => {
      const userToken = await createUserAndLogin(USER_ROLES.USER);

      const invalidDateRes = await request(app)
        .get('/api/events/search')
        .query({ startDate: 'bad-date' })
        .set('Authorization', `Bearer ${userToken}`);

      const reversedDateRes = await request(app)
        .get('/api/events/search')
        .query({ startDate: futureIso(10), endDate: futureIso(2) })
        .set('Authorization', `Bearer ${userToken}`);

      const invalidPriceRes = await request(app)
        .get('/api/events/search')
        .query({ minPrice: 'abc' })
        .set('Authorization', `Bearer ${userToken}`);

      const negativePriceRes = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '-5' })
        .set('Authorization', `Bearer ${userToken}`);

      const reversedPriceRes = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '200', maxPrice: '50' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(invalidDateRes.status).toBe(400);
      expect(reversedDateRes.status).toBe(400);
      expect(invalidPriceRes.status).toBe(400);
      expect(negativePriceRes.status).toBe(400);
      expect(reversedPriceRes.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows an admin to update an existing event including keeping its own eventCode', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);
      const eventId = await seedEvent({
        eventCode: 'EVT-UPD-1',
        name: 'Original Title',
        venue: 'Original Venue',
        category: 'concert',
        dateTime: new Date(futureIso(10)),
        ticketPrice: 50,
        seatsAvailable: 100,
      });

      const updatedDate = futureIso(20);
      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'evt-upd-1',
          name: 'Updated Title',
          venue: 'Updated Arena',
          ticketPrice: 85,
          dateTime: updatedDate,
        });

      expect(response.status).toBe(200);
      expect(response.body.event).toEqual(
        expect.objectContaining({
          id: eventId,
          eventCode: 'EVT-UPD-1',
          name: 'Updated Title',
          venue: 'Updated Arena',
          ticketPrice: 85,
        })
      );
      expect(new Date(response.body.event.dateTime).toISOString()).toBe(updatedDate);
    });

    it('blocks non-admin and unauthenticated users from updating events', async () => {
      const userToken = await createUserAndLogin(USER_ROLES.USER);
      const eventId = await seedEvent({
        eventCode: 'EVT-UPD-LOCK',
        name: 'Locked Event',
        venue: 'Main Hall',
        category: 'theatre',
        dateTime: new Date(futureIso(6)),
        ticketPrice: 40,
        seatsAvailable: 60,
      });

      const unauthRes = await request(app).put(`/api/events/${eventId}`).send({ name: 'Nope' });
      const userRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Nope' });

      expect(unauthRes.status).toBe(401);
      expect(userRes.status).toBe(403);
    });

    it('rejects updating an event to a past dateTime with HTTP 400', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);
      const eventId = await seedEvent({
        eventCode: 'EVT-UPD-PAST',
        name: 'Future Event',
        venue: 'Main Hall',
        category: 'conference',
        dateTime: new Date(futureIso(6)),
        ticketPrice: 100,
        seatsAvailable: 100,
      });

      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: pastIso(1) });

      expect(response.status).toBe(400);
      expect(typeof response.body.message).toBe('string');
    });

    it('rejects updating eventCode to another existing event code with HTTP 409', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);
      await seedEvent({
        eventCode: 'EVT-TAKEN',
        name: 'First Event',
        venue: 'Hall 1',
        category: 'concert',
        dateTime: new Date(futureIso(6)),
        ticketPrice: 50,
        seatsAvailable: 100,
      });
      const secondId = await seedEvent({
        eventCode: 'EVT-OTHER',
        name: 'Second Event',
        venue: 'Hall 2',
        category: 'concert',
        dateTime: new Date(futureIso(8)),
        ticketPrice: 60,
        seatsAvailable: 100,
      });

      const response = await request(app)
        .put(`/api/events/${secondId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'evt-taken' });

      expect(response.status).toBe(409);
      expect(typeof response.body.message).toBe('string');
    });

    it('returns HTTP 400 for an invalid event ID and HTTP 404 for a missing event on update', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);
      const missingId = new mongoose.Types.ObjectId().toString();

      const invalidIdRes = await request(app)
        .put('/api/events/not-a-valid-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated' });

      const missingRes = await request(app)
        .put(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated' });

      expect(invalidIdRes.status).toBe(400);
      expect(missingRes.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows an admin to delete an event without confirmed bookings and returns HTTP 200', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);
      const eventId = await seedEvent({
        eventCode: 'EVT-DEL-1',
        name: 'Deletable Event',
        venue: 'Side Hall',
        category: 'theatre',
        dateTime: new Date(futureIso(9)),
        ticketPrice: 35,
        seatsAvailable: 50,
      });

      const response = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      const stored = await mongoose.connection
        .db!.collection('events')
        .findOne({ _id: new mongoose.Types.ObjectId(eventId) });
      expect(stored).toBeNull();
    });

    it('blocks non-admin and unauthenticated users from deleting events', async () => {
      const userToken = await createUserAndLogin(USER_ROLES.USER);
      const eventId = await seedEvent({
        eventCode: 'EVT-DEL-LOCK',
        name: 'Protected Event',
        venue: 'Main Hall',
        category: 'concert',
        dateTime: new Date(futureIso(9)),
        ticketPrice: 45,
        seatsAvailable: 80,
      });

      const unauthRes = await request(app).delete(`/api/events/${eventId}`);
      const userRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(unauthRes.status).toBe(401);
      expect(userRes.status).toBe(403);

      const stored = await mongoose.connection
        .db!.collection('events')
        .findOne({ _id: new mongoose.Types.ObjectId(eventId) });
      expect(stored).not.toBeNull();
    });

    it('returns HTTP 400 for an invalid event ID and HTTP 404 for a missing event on delete', async () => {
      const adminToken = await createUserAndLogin(USER_ROLES.ADMIN);
      const missingId = new mongoose.Types.ObjectId().toString();

      const invalidIdRes = await request(app)
        .delete('/api/events/not-a-valid-id')
        .set('Authorization', `Bearer ${adminToken}`);

      const missingRes = await request(app)
        .delete(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(invalidIdRes.status).toBe(400);
      expect(missingRes.status).toBe(404);
    });
  });
});
