import { describe, expect, it } from 'vitest';
import categoryConference from '../assets/events/category-conference.jpg';
import categorySports from '../assets/events/category-sports.jpg';
import categoryTheatre from '../assets/events/category-theatre.jpg';
import defaultEventImage from '../assets/events/default-event.jpg';
import demoConcert1 from '../assets/events/demo-concert-1.jpg';
import demoConcert2 from '../assets/events/demo-concert-2.jpg';
import demoConcert3 from '../assets/events/demo-concert-3.jpg';
import { getEventImage } from './eventImages';

describe('getEventImage', () => {
  it('maps each approved demo concert code to a distinct local image asset', () => {
    const ka = getEventImage({
      eventCode: 'DEMO-KA-2026',
      name: 'Karan Aujla — Demo Concert',
      category: 'concert',
    });
    const hs = getEventImage({
      eventCode: 'DEMO-HS-2026',
      name: 'Honey Singh — Demo Concert',
      category: 'concert',
    });
    const kg = getEventImage({
      eventCode: 'demo-kg-2026',
      name: 'King — Demo Concert',
      category: 'concert',
    });

    expect(ka.src).toBe(demoConcert1);
    expect(hs.src).toBe(demoConcert2);
    expect(kg.src).toBe(demoConcert3);
    expect(new Set([ka.src, hs.src, kg.src]).size).toBe(3);
    expect(ka.alt).toContain('Karan Aujla — Demo Concert');
  });

  it('uses dedicated category-based artwork for all six canonical categories', () => {
    const movies = getEventImage({
      eventCode: 'EVT-FUTURE-0',
      name: 'Indie Premiere',
      category: 'movies',
    });
    const comedy = getEventImage({
      eventCode: 'EVT-FUTURE-C',
      name: 'Stand-up Special',
      category: 'comedy',
    });
    const concert = getEventImage({
      eventCode: 'EVT-FUTURE-1',
      name: 'Future Symphony',
      category: 'Concert',
    });
    const theatre = getEventImage({
      eventCode: 'EVT-FUTURE-2',
      name: 'Winter Play',
      category: 'theatre',
    });
    const sports = getEventImage({
      eventCode: 'EVT-FUTURE-S',
      name: 'Evening Derby',
      category: 'sports',
    });
    const conference = getEventImage({
      eventCode: 'EVT-FUTURE-3',
      name: 'Dev Summit',
      category: 'conference',
    });

    expect(concert.src).toBe(demoConcert2);
    expect(theatre.src).toBe(categoryTheatre);
    expect(sports.src).toBe(categorySports);
    expect(conference.src).toBe(categoryConference);
    expect(
      new Set([movies.src, comedy.src, concert.src, theatre.src, sports.src, conference.src]).size
    ).toBe(6);
    expect([movies.src, comedy.src, concert.src, theatre.src, sports.src, conference.src]).not.toContain(
      defaultEventImage
    );
  });

  it('falls back to the default event image for unknown categories', () => {
    const custom = getEventImage({
      eventCode: 'EVT-CUSTOM-1',
      name: 'Community Workshop',
      category: 'workshop',
    });

    expect(custom.src).toBe(defaultEventImage);
    expect(custom.categoryLabel).toBe('workshop');
  });

  it('maps unique local artwork to DEMO-MV-* movie and DEMO-CM-* comedy listings', () => {
    const mvA = getEventImage({
      eventCode: 'DEMO-MV-2026A',
      name: 'Monsoon Meridian (IMAX) — Demo Screening',
      category: 'movies',
    });
    const mvB = getEventImage({
      eventCode: 'DEMO-MV-2026B',
      name: 'Midnight Metro Chronicles — Demo Premiere',
      category: 'movies',
    });
    const cmA = getEventImage({
      eventCode: 'DEMO-CM-2026A',
      name: 'Late Night Crowdwork Club — Demo Comedy Special',
      category: 'comedy',
    });
    const cmB = getEventImage({
      eventCode: 'DEMO-CM-2026B',
      name: 'Traffic & Filter Coffee — Demo Stand-up Tour',
      category: 'comedy',
    });

    expect(mvA.src).not.toBe(defaultEventImage);
    expect(mvB.src).not.toBe(defaultEventImage);
    expect(cmA.src).not.toBe(defaultEventImage);
    expect(cmB.src).not.toBe(defaultEventImage);

    expect(mvA.src).not.toBe(mvB.src);
    expect(cmA.src).not.toBe(cmB.src);
    expect(new Set([mvA.src, mvB.src, cmA.src, cmB.src, demoConcert1, demoConcert2, demoConcert3]).size).toBeGreaterThanOrEqual(5);
  });

  it('uses dedicated category fallback images for movies and comedy events', () => {
    const movie = getEventImage({
      eventCode: 'EVT-MV-FUTURE',
      name: 'Independent Cinema Festival',
      category: 'Movies',
    });
    const comedy = getEventImage({
      eventCode: 'EVT-CM-FUTURE',
      name: 'Weekend Stand-Up Showcase',
      category: 'comedy',
    });

    expect(movie.src).not.toBe(defaultEventImage);
    expect(comedy.src).not.toBe(defaultEventImage);
    expect(movie.src).not.toBe(demoConcert2);
    expect(comedy.src).not.toBe(demoConcert2);
    expect(movie.src).not.toBe(comedy.src);
    expect(movie.categoryLabel).toBe('movies');
    expect(comedy.categoryLabel).toBe('comedy');
  });

  it('prefers uploaded posterUrl resolved against backend origin and falls back cleanly when removed', () => {
    const withPoster = getEventImage({
      eventCode: 'DEMO-KA-2026',
      name: 'Karan Aujla — Demo Concert',
      category: 'concert',
      posterUrl: '/uploads/posters/custom-poster.jpg',
    });

    expect(withPoster.src).toBe('http://localhost:5000/uploads/posters/custom-poster.jpg');
    expect(withPoster.src).not.toBe(demoConcert1);

    const withoutPoster = getEventImage({
      eventCode: 'EVT-NEW-1',
      name: 'Spring Theatre Play',
      category: 'theatre',
      posterUrl: null,
    });
    expect(withoutPoster.src).toBe(categoryTheatre);
  });
});
