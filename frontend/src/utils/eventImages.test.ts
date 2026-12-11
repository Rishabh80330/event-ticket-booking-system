import { describe, expect, it } from 'vitest';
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

  it('uses category-based fallbacks for future non-demo events', () => {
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
    const conference = getEventImage({
      eventCode: 'EVT-FUTURE-3',
      name: 'Dev Summit',
      category: 'conference',
    });

    expect(concert.src).toBe(demoConcert2);
    expect(theatre.src).toBe(demoConcert3);
    expect(conference.src).toBe(defaultEventImage);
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
});
