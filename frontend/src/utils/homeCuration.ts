import type { EventDto } from '../types/api';
import { isEventStarted } from './formatters';

export const FILLING_FAST_MAX_SEATS = 20;
const SHELF_LIMIT = 3;

export interface CuratedHomeEvents {
  heroEvent: EventDto | null;
  fillingFastEvents: EventDto[];
  featuredEvents: EventDto[];
  chronologicalUpcoming: EventDto[];
  movieEvents: EventDto[];
  comedyEvents: EventDto[];
  concertEvents: EventDto[];
  theatreEvents: EventDto[];
  sportsEvents: EventDto[];
  conferenceEvents: EventDto[];
}

export function sortEventsChronologically(events: EventDto[]): EventDto[] {
  return [...events].sort(
    (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
  );
}

export function countEventsByCategory(events: EventDto[]): Record<string, number> {
  return events.reduce<Record<string, number>>((counts, event) => {
    const key = event.category.trim().toLowerCase();
    if (key) {
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, {});
}

export function curateHomeEvents(events: EventDto[], nowMs = Date.now()): CuratedHomeEvents {
  const chronologicalUpcoming = sortEventsChronologically(events);

  const bookableUpcoming = chronologicalUpcoming.filter(
    (event) => !isEventStarted(event.dateTime, nowMs) && event.seatsAvailable > 0
  );

  const heroEvent = bookableUpcoming[0] ?? chronologicalUpcoming[0] ?? null;

  const fillingFastEvents = [...bookableUpcoming]
    .filter((event) => event.seatsAvailable <= FILLING_FAST_MAX_SEATS)
    .sort((a, b) => {
      if (a.seatsAvailable !== b.seatsAvailable) {
        return a.seatsAvailable - b.seatsAvailable;
      }
      return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
    })
    .slice(0, SHELF_LIMIT);

  const featuredEvents = (
    bookableUpcoming.length > 0 ? bookableUpcoming : chronologicalUpcoming
  ).slice(0, SHELF_LIMIT);

  const byCategory = (slug: string): EventDto[] =>
    chronologicalUpcoming.filter((event) => event.category.trim().toLowerCase() === slug);

  return {
    heroEvent,
    fillingFastEvents,
    featuredEvents,
    chronologicalUpcoming,
    movieEvents: byCategory('movies'),
    comedyEvents: byCategory('comedy'),
    concertEvents: byCategory('concert'),
    theatreEvents: byCategory('theatre'),
    sportsEvents: byCategory('sports'),
    conferenceEvents: byCategory('conference'),
  };
}
