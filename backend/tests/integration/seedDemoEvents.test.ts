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
  DEMO_EVENT_CATALOG,
  runSeedDemoEventsCli,
  seedDemoEvents,
} from '../../src/scripts/seedDemoEvents';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/testDb';

function futureDate(daysAhead: number): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('Demo event seeding script (seedDemoEvents)', () => {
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

  it('seeds clearly labelled future movie and stand-up comedy demo events with unique DEMO-* codes', async () => {
    const beforeMs = Date.now();
    const result = await seedDemoEvents();

    expect(DEMO_EVENT_CATALOG.length).toBeGreaterThanOrEqual(4);
    expect(result.createdCount).toBe(DEMO_EVENT_CATALOG.length);
    expect(result.skippedCount).toBe(0);
    expect(result.totalCatalogCount).toBe(DEMO_EVENT_CATALOG.length);
    expect(result.createdCodes).toHaveLength(DEMO_EVENT_CATALOG.length);

    const storedEvents = await Event.find({}).sort({ eventCode: 1 });
    expect(storedEvents).toHaveLength(DEMO_EVENT_CATALOG.length);

    const movieEvents = storedEvents.filter((event) => event.category === 'movies');
    const comedyEvents = storedEvents.filter((event) => event.category === 'comedy');

    expect(movieEvents.length).toBeGreaterThanOrEqual(2);
    expect(comedyEvents.length).toBeGreaterThanOrEqual(2);

    const codes = new Set<string>();
    for (const event of storedEvents) {
      expect(event.eventCode).toMatch(/^DEMO-/);
      expect(codes.has(event.eventCode)).toBe(false);
      codes.add(event.eventCode);

      expect(event.name).toMatch(/demo/i);
      expect(event.dateTime.getTime()).toBeGreaterThan(beforeMs);
      expect(event.ticketPrice).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(event.seatsAvailable)).toBe(true);
      expect(event.seatsAvailable).toBeGreaterThan(0);
    }
  });

  it('is strictly idempotent via $setOnInsert and preserves modified seat counts on re-run', async () => {
    const firstResult = await seedDemoEvents();
    expect(firstResult.createdCount).toBe(DEMO_EVENT_CATALOG.length);

    const targetEvent = await Event.findOne({ category: 'movies' });
    expect(targetEvent).not.toBeNull();

    const originalName = targetEvent!.name;
    const originalVenue = targetEvent!.venue;
    const originalPrice = targetEvent!.ticketPrice;
    const originalDateMs = targetEvent!.dateTime.getTime();
    const adjustedSeats = Math.max(0, targetEvent!.seatsAvailable - 3);
    targetEvent!.seatsAvailable = adjustedSeats;
    await targetEvent!.save();
    const savedUpdatedAtMs = targetEvent!.updatedAt.getTime();

    const secondResult = await seedDemoEvents();
    expect(secondResult.createdCount).toBe(0);
    expect(secondResult.skippedCount).toBe(DEMO_EVENT_CATALOG.length);
    expect(secondResult.createdCodes).toEqual([]);

    const allEvents = await Event.find({});
    expect(allEvents).toHaveLength(DEMO_EVENT_CATALOG.length);

    const reloaded = await Event.findById(targetEvent!._id);
    expect(reloaded).not.toBeNull();
    expect(reloaded!.name).toBe(originalName);
    expect(reloaded!.venue).toBe(originalVenue);
    expect(reloaded!.ticketPrice).toBe(originalPrice);
    expect(reloaded!.dateTime.getTime()).toBe(originalDateMs);
    expect(reloaded!.seatsAvailable).toBe(adjustedSeats);
    expect(reloaded!.updatedAt.getTime()).toBe(savedUpdatedAtMs);
  });

  it('never overwrites, modifies, or deletes existing concert records, users, or bookings', async () => {
    const existingConcerts = await Event.create([
      {
        eventCode: 'DEMO-KA-2026',
        name: 'Karan Aujla — Demo Concert',
        venue: 'Demo Arena, Delhi NCR',
        category: 'concert',
        dateTime: futureDate(15),
        ticketPrice: 1250,
        seatsAvailable: 14,
      },
      {
        eventCode: 'DEMO-HS-2026',
        name: 'Honey Singh — Demo Concert',
        venue: 'Demo Dome, Mumbai',
        category: 'concert',
        dateTime: futureDate(22),
        ticketPrice: 1499,
        seatsAvailable: 80,
      },
      {
        eventCode: 'DEMO-KG-2026',
        name: 'King — Demo Concert',
        venue: 'Demo Amphitheatre, Bengaluru',
        category: 'concert',
        dateTime: futureDate(30),
        ticketPrice: 999,
        seatsAvailable: 65,
      },
    ]);

    const passwordHash = await bcrypt.hash('ExistingPass123!', 10);
    const existingUser = await User.create({
      name: 'Existing Attendee',
      email: 'attendee.preserve@example.com',
      passwordHash,
      role: USER_ROLES.USER,
    });

    const kaConcert = existingConcerts[0];
    const existingBooking = await Booking.create({
      user: existingUser._id,
      event: kaConcert._id,
      tickets: 2,
      totalPrice: kaConcert.ticketPrice * 2,
      status: BOOKING_STATUS.CONFIRMED,
      bookedAt: new Date(),
      eventSnapshot: {
        eventCode: kaConcert.eventCode,
        name: kaConcert.name,
        venue: kaConcert.venue,
        category: kaConcert.category,
        dateTime: kaConcert.dateTime,
        ticketPrice: kaConcert.ticketPrice,
      },
    });

    const result = await seedDemoEvents();
    expect(result.createdCount).toBe(DEMO_EVENT_CATALOG.length);

    const totalEvents = await Event.countDocuments({});
    expect(totalEvents).toBe(3 + DEMO_EVENT_CATALOG.length);

    const preservedConcerts = await Event.find({
      eventCode: { $in: ['DEMO-KA-2026', 'DEMO-HS-2026', 'DEMO-KG-2026'] },
    }).sort({ eventCode: 1 });
    expect(preservedConcerts).toHaveLength(3);

    const byCode = new Map(preservedConcerts.map((item) => [item.eventCode, item]));
    expect(byCode.get('DEMO-KA-2026')!.name).toBe('Karan Aujla — Demo Concert');
    expect(byCode.get('DEMO-KA-2026')!.venue).toBe('Demo Arena, Delhi NCR');
    expect(byCode.get('DEMO-KA-2026')!.ticketPrice).toBe(1250);
    expect(byCode.get('DEMO-KA-2026')!.seatsAvailable).toBe(14);

    expect(byCode.get('DEMO-HS-2026')!.name).toBe('Honey Singh — Demo Concert');
    expect(byCode.get('DEMO-HS-2026')!.ticketPrice).toBe(1499);
    expect(byCode.get('DEMO-HS-2026')!.seatsAvailable).toBe(80);

    expect(byCode.get('DEMO-KG-2026')!.name).toBe('King — Demo Concert');
    expect(byCode.get('DEMO-KG-2026')!.ticketPrice).toBe(999);
    expect(byCode.get('DEMO-KG-2026')!.seatsAvailable).toBe(65);

    const preservedUser = await User.findById(existingUser._id);
    expect(preservedUser).not.toBeNull();
    expect(preservedUser!.email).toBe('attendee.preserve@example.com');

    const preservedBooking = await Booking.findById(existingBooking._id);
    expect(preservedBooking).not.toBeNull();
    expect(preservedBooking!.tickets).toBe(2);
    expect(preservedBooking!.status).toBe(BOOKING_STATUS.CONFIRMED);
  });

  it('supports searching and booking seeded movie and comedy events via existing REST APIs', async () => {
    await seedDemoEvents();

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Category Tester',
      email: 'category.tester@example.com',
      password: 'Password123!',
    });
    expect(registerRes.status).toBe(201);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'category.tester@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.token as string;

    const moviesSearch = await request(app)
      .get('/api/events/search')
      .query({ category: 'movies' })
      .set('Authorization', `Bearer ${token}`);
    expect(moviesSearch.status).toBe(200);
    expect(moviesSearch.body.events.length).toBeGreaterThanOrEqual(2);

    const comedySearch = await request(app)
      .get('/api/events/search')
      .query({ category: 'comedy' })
      .set('Authorization', `Bearer ${token}`);
    expect(comedySearch.status).toBe(200);
    expect(comedySearch.body.events.length).toBeGreaterThanOrEqual(2);

    const movieEvent = moviesSearch.body.events[0] as {
      id: string;
      seatsAvailable: number;
      ticketPrice: number;
    };
    const bookMovieRes = await request(app)
      .post(`/api/events/${movieEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(bookMovieRes.status).toBe(201);
    expect(bookMovieRes.body.seatsAvailable).toBe(movieEvent.seatsAvailable - 2);
    expect(bookMovieRes.body.booking.eventSnapshot.category).toBe('movies');

    const comedyEvent = comedySearch.body.events[0] as {
      id: string;
      seatsAvailable: number;
    };
    const bookComedyRes = await request(app)
      .post(`/api/events/${comedyEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });

    expect(bookComedyRes.status).toBe(201);
    expect(bookComedyRes.body.seatsAvailable).toBe(comedyEvent.seatsAvailable - 1);
    expect(bookComedyRes.body.booking.eventSnapshot.category).toBe('comedy');
  });

  it('fails safely without partial writes when a catalog contains invalid or duplicate entries', async () => {
    await expect(
      seedDemoEvents(new Date(), [
        {
          eventCode: 'DEMO-MV-VALID-FIRST',
          name: 'Valid Demo Film — Demo Screening',
          venue: 'PVR ICON, Mumbai',
          category: 'movies',
          daysFromNow: 10,
          hourUtc: 14,
          ticketPrice: 400,
          seatsAvailable: 20,
        },
        {
          eventCode: 'DEMO-CM-INVALID',
          name: 'Broken Demo Entry — Demo Show',
          venue: 'Studio, Bengaluru',
          category: 'comedy',
          daysFromNow: 12,
          hourUtc: 15,
          ticketPrice: -50,
          seatsAvailable: 10,
        },
      ])
    ).rejects.toThrow(/non-negative/i);

    expect(await Event.countDocuments({})).toBe(0);

    await expect(
      seedDemoEvents(new Date(), [
        DEMO_EVENT_CATALOG[0],
        { ...DEMO_EVENT_CATALOG[0], name: 'Duplicate Code Demo — Demo Screening' },
      ])
    ).rejects.toThrow(/duplicate eventCode/i);

    expect(await Event.countDocuments({})).toBe(0);
  });

  it('refuses CLI execution when NODE_ENV is test', async () => {
    await expect(runSeedDemoEventsCli()).rejects.toThrow(/NODE_ENV is "test"/i);
  });
});
