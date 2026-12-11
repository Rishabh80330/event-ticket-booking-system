import path from 'path';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase, sanitizeMongoError } from '../config/db';
import { BadRequestError } from '../errors/AppError';
import Event from '../models/Event';
import { CreateEventInput, validateCreateEventInput } from '../validators/eventValidator';

const TEST_DB_NAME = 'eventease_test';

export interface DemoEventSeedDefinition {
  eventCode: string;
  name: string;
  venue: string;
  category: 'movies' | 'comedy';
  daysFromNow: number;
  hourUtc: number;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface SeedDemoEventsResult {
  createdCount: number;
  skippedCount: number;
  totalCatalogCount: number;
  createdCodes: string[];
}

export const DEMO_EVENT_CATALOG: readonly DemoEventSeedDefinition[] = [
  {
    eventCode: 'DEMO-MV-2026A',
    name: 'Monsoon Meridian (IMAX) — Demo Screening',
    venue: 'PVR ICON, Phoenix Palladium, Mumbai',
    category: 'movies',
    daysFromNow: 7,
    hourUtc: 14,
    ticketPrice: 450,
    seatsAvailable: 12,
  },
  {
    eventCode: 'DEMO-MV-2026B',
    name: 'Midnight Metro Chronicles — Demo Premiere',
    venue: 'PVR Director’s Cut, Ambience Mall, Delhi NCR',
    category: 'movies',
    daysFromNow: 11,
    hourUtc: 15,
    ticketPrice: 380,
    seatsAvailable: 64,
  },
  {
    eventCode: 'DEMO-MV-2026C',
    name: 'Deccan Express 1998 — Demo Festival Cut',
    venue: 'INOX Megaplex, Garuda Mall, Bengaluru',
    category: 'movies',
    daysFromNow: 16,
    hourUtc: 13,
    ticketPrice: 320,
    seatsAvailable: 48,
  },
  {
    eventCode: 'DEMO-CM-2026A',
    name: 'Late Night Crowdwork Club — Demo Comedy Special',
    venue: 'The Habitat Studios, Khar, Mumbai',
    category: 'comedy',
    daysFromNow: 9,
    hourUtc: 15,
    ticketPrice: 699,
    seatsAvailable: 9,
  },
  {
    eventCode: 'DEMO-CM-2026B',
    name: 'Traffic & Filter Coffee — Demo Stand-up Tour',
    venue: 'Good Shepherd Auditorium, Bengaluru',
    category: 'comedy',
    daysFromNow: 14,
    hourUtc: 14,
    ticketPrice: 599,
    seatsAvailable: 35,
  },
  {
    eventCode: 'DEMO-CM-2026C',
    name: 'Capital Laugh Collective — Demo Open Mic Gala',
    venue: 'Stein Auditorium, India Habitat Centre, Delhi NCR',
    category: 'comedy',
    daysFromNow: 19,
    hourUtc: 14,
    ticketPrice: 499,
    seatsAvailable: 52,
  },
];

function resolveFutureUtcDate(daysFromNow: number, hourUtc: number, now: Date): Date {
  const target = new Date(now.getTime() + daysFromNow * 24 * 60 * 60 * 1000);
  target.setUTCHours(hourUtc, 30, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  return target;
}

/**
 * Validates every catalog entry up front before any database write runs so invalid
 * definitions fail cleanly with zero partial inserts.
 */
export function buildValidatedSeedEntries(
  catalog: readonly DemoEventSeedDefinition[] = DEMO_EVENT_CATALOG,
  now = new Date()
): CreateEventInput[] {
  const seenCodes = new Set<string>();

  return catalog.map((template) => {
    const candidateDate = resolveFutureUtcDate(template.daysFromNow, template.hourUtc, now);
    const validated = validateCreateEventInput({
      eventCode: template.eventCode,
      name: template.name,
      venue: template.venue,
      category: template.category,
      dateTime: candidateDate,
      ticketPrice: template.ticketPrice,
      seatsAvailable: template.seatsAvailable,
    });

    if (seenCodes.has(validated.eventCode)) {
      throw new BadRequestError(`Duplicate eventCode "${validated.eventCode}" in demo seed catalog.`);
    }
    seenCodes.add(validated.eventCode);

    return validated;
  });
}

/**
 * Idempotently inserts fictional demo movie and stand-up comedy events using $setOnInsert.
 * Existing events (including concert listings, prices, and seat counts), users, and bookings
 * are never overwritten, modified, or deleted.
 */
export async function seedDemoEvents(
  now = new Date(),
  catalog: readonly DemoEventSeedDefinition[] = DEMO_EVENT_CATALOG
): Promise<SeedDemoEventsResult> {
  const validatedEntries = buildValidatedSeedEntries(catalog, now);
  const createdCodes: string[] = [];
  let skippedCount = 0;

  for (const validated of validatedEntries) {
    const timestamp = new Date();
    const updateResult = await Event.updateOne(
      { eventCode: validated.eventCode },
      {
        $setOnInsert: {
          ...validated,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      },
      {
        upsert: true,
        timestamps: false,
      }
    );

    if (updateResult.upsertedCount > 0) {
      createdCodes.push(validated.eventCode);
    } else {
      skippedCount += 1;
    }
  }

  return {
    createdCount: createdCodes.length,
    skippedCount,
    totalCatalogCount: validatedEntries.length,
    createdCodes,
  };
}

export async function runSeedDemoEventsCli(): Promise<void> {
  if (process.env.NODE_ENV === 'test') {
    throw new Error('Refusing to run demo event seeding script when NODE_ENV is "test".');
  }

  dotenv.config({ path: path.resolve(__dirname, '../../.env') });

  // Validate seed entries before connecting so invalid runs fail fast without opening DB sockets.
  buildValidatedSeedEntries(DEMO_EVENT_CATALOG);

  let connected = false;
  try {
    const conn = await connectDatabase();
    connected = true;

    const dbName = conn.connection.name;
    if (dbName === TEST_DB_NAME || dbName.toLowerCase().endsWith('_test')) {
      throw new Error(`Refusing to seed demo events into test database "${dbName}".`);
    }

    const result = await seedDemoEvents();
    console.log(
      `[SeedDemoEvents] Processed ${result.totalCatalogCount} demo events in "${dbName}": ${result.createdCount} created, ${result.skippedCount} skipped.`
    );
  } finally {
    if (connected) {
      await disconnectDatabase();
    }
  }
}

if (require.main === module) {
  runSeedDemoEventsCli().catch((error: unknown) => {
    console.error(`[SeedDemoEvents] Failure: ${sanitizeMongoError(error)}`);
    process.exitCode = 1;
  });
}
