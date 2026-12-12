import { describe, expect, it } from 'vitest';
import type { EventDto } from '../types/api';
import { countEventsByCategory, curateHomeEvents } from './homeCuration';

const NOW_MS = Date.UTC(2027, 0, 10, 12, 0, 0);

function makeEvent(overrides: Partial<EventDto>): EventDto {
  return {
    id: 'evt-default',
    eventCode: 'EVT-DEF-1',
    name: 'Default Event',
    venue: 'Main Arena',
    category: 'concert',
    dateTime: new Date(NOW_MS + 5 * 86_400_000).toISOString(),
    ticketPrice: 999,
    seatsAvailable: 50,
    createdAt: new Date(NOW_MS - 86_400_000).toISOString(),
    updatedAt: new Date(NOW_MS - 86_400_000).toISOString(),
    ...overrides,
  };
}

describe('homeCuration utilities', () => {
  it('selects earliest bookable upcoming event as hero and sorts Filling Fast by fewest seats then date', () => {
    const started = makeEvent({
      id: 'started',
      dateTime: new Date(NOW_MS - 3_600_000).toISOString(),
      seatsAvailable: 2,
    });
    const soldOutSoon = makeEvent({
      id: 'sold-out',
      dateTime: new Date(NOW_MS + 1 * 86_400_000).toISOString(),
      seatsAvailable: 0,
    });
    const bookableSecond = makeEvent({
      id: 'bookable-second',
      name: 'Bookable Concert B',
      dateTime: new Date(NOW_MS + 4 * 86_400_000).toISOString(),
      seatsAvailable: 5,
    });
    const bookableFirst = makeEvent({
      id: 'bookable-first',
      name: 'Bookable Concert A',
      dateTime: new Date(NOW_MS + 2 * 86_400_000).toISOString(),
      seatsAvailable: 5,
    });
    const lowSeatLater = makeEvent({
      id: 'low-seat-later',
      name: 'Urgent Sports Match',
      category: 'sports',
      dateTime: new Date(NOW_MS + 7 * 86_400_000).toISOString(),
      seatsAvailable: 1,
    });

    const curated = curateHomeEvents(
      [bookableSecond, soldOutSoon, started, lowSeatLater, bookableFirst],
      NOW_MS
    );

    expect(curated.heroEvent?.id).toBe('bookable-first');
    expect(curated.fillingFastEvents.map((e) => e.id)).toEqual([
      'low-seat-later',
      'bookable-first',
      'bookable-second',
    ]);
    expect(curated.featuredEvents.map((e) => e.id)).toEqual([
      'bookable-first',
      'bookable-second',
      'low-seat-later',
    ]);
  });

  it('falls back cleanly when all upcoming events are sold out and counts categories case-insensitively', () => {
    const soldOutEarly = makeEvent({
      id: 'sold-1',
      category: 'Concert',
      dateTime: new Date(NOW_MS + 1 * 86_400_000).toISOString(),
      seatsAvailable: 0,
    });
    const soldOutLate = makeEvent({
      id: 'sold-2',
      category: ' theatre ',
      dateTime: new Date(NOW_MS + 3 * 86_400_000).toISOString(),
      seatsAvailable: 0,
    });

    const curated = curateHomeEvents([soldOutLate, soldOutEarly], NOW_MS);
    expect(curated.heroEvent?.id).toBe('sold-1');
    expect(curated.fillingFastEvents).toEqual([]);
    expect(curated.featuredEvents.map((e) => e.id)).toEqual(['sold-1', 'sold-2']);

    expect(countEventsByCategory([soldOutLate, soldOutEarly])).toEqual({
      concert: 1,
      theatre: 1,
    });
  });

  it('groups upcoming events chronologically into dedicated category shelves case-insensitively', () => {
    const movieLate = makeEvent({
      id: 'mv-2',
      eventCode: 'DEMO-MV-2026B',
      name: 'Midnight Metro Chronicles — Demo Premiere',
      category: 'Movies',
      dateTime: new Date(NOW_MS + 12 * 86_400_000).toISOString(),
    });
    const movieEarly = makeEvent({
      id: 'mv-1',
      eventCode: 'DEMO-MV-2026A',
      name: 'Monsoon Meridian (IMAX) — Demo Screening',
      category: 'movies',
      dateTime: new Date(NOW_MS + 6 * 86_400_000).toISOString(),
    });
    const comedy = makeEvent({
      id: 'cm-1',
      eventCode: 'DEMO-CM-2026A',
      name: 'Late Night Crowdwork Club — Demo Comedy Special',
      category: ' COMEDY ',
      dateTime: new Date(NOW_MS + 8 * 86_400_000).toISOString(),
    });
    const concert = makeEvent({
      id: 'cn-1',
      eventCode: 'DEMO-KA-2026',
      category: 'concert',
      dateTime: new Date(NOW_MS + 7 * 86_400_000).toISOString(),
    });
    const theatre = makeEvent({
      id: 'th-1',
      category: 'theatre',
      dateTime: new Date(NOW_MS + 9 * 86_400_000).toISOString(),
    });
    const sports = makeEvent({
      id: 'sp-1',
      category: 'sports',
      dateTime: new Date(NOW_MS + 10 * 86_400_000).toISOString(),
    });
    const conference = makeEvent({
      id: 'cf-1',
      category: 'conference',
      dateTime: new Date(NOW_MS + 11 * 86_400_000).toISOString(),
    });

    const curated = curateHomeEvents(
      [movieLate, conference, sports, comedy, theatre, movieEarly, concert],
      NOW_MS
    );

    expect(curated.movieEvents.map((event) => event.id)).toEqual(['mv-1', 'mv-2']);
    expect(curated.comedyEvents.map((event) => event.id)).toEqual(['cm-1']);
    expect(curated.concertEvents.map((event) => event.id)).toEqual(['cn-1']);
    expect(curated.theatreEvents.map((event) => event.id)).toEqual(['th-1']);
    expect(curated.sportsEvents.map((event) => event.id)).toEqual(['sp-1']);
    expect(curated.conferenceEvents.map((event) => event.id)).toEqual(['cf-1']);
  });
});
