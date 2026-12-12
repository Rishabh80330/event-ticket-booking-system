import { resolveApiAssetUrl } from '../api/httpClient';
import categoryConference from '../assets/events/category-conference.jpg';
import categorySports from '../assets/events/category-sports.jpg';
import categoryTheatre from '../assets/events/category-theatre.jpg';
import defaultEventImage from '../assets/events/default-event.jpg';
import demoComedy1 from '../assets/events/demo-comedy-1.jpg';
import demoComedy2 from '../assets/events/demo-comedy-2.jpg';
import demoComedy3 from '../assets/events/demo-comedy-3.jpg';
import demoConcert1 from '../assets/events/demo-concert-1.jpg';
import demoConcert2 from '../assets/events/demo-concert-2.jpg';
import demoConcert3 from '../assets/events/demo-concert-3.jpg';
import demoMovie1 from '../assets/events/demo-movie-1.jpg';
import demoMovie2 from '../assets/events/demo-movie-2.jpg';
import demoMovie3 from '../assets/events/demo-movie-3.jpg';
import type { EventDto } from '../types/api';

export interface EventImageAsset {
  src: string;
  alt: string;
  categoryLabel: string;
}

const DEMO_EVENT_IMAGES: Record<string, string> = {
  'DEMO-KA-2026': demoConcert1,
  'DEMO-HS-2026': demoConcert2,
  'DEMO-KG-2026': demoConcert3,
  'DEMO-MV-2026A': demoMovie1,
  'DEMO-MV-2026B': demoMovie2,
  'DEMO-MV-2026C': demoMovie3,
  'DEMO-CM-2026A': demoComedy1,
  'DEMO-CM-2026B': demoComedy2,
  'DEMO-CM-2026C': demoComedy3,
};

const CATEGORY_EVENT_IMAGES: Record<string, string> = {
  movies: demoMovie1,
  comedy: demoComedy1,
  concert: demoConcert2,
  theatre: categoryTheatre,
  sports: categorySports,
  conference: categoryConference,
};

/**
 * Resolves an image asset for an event card or showcase.
 * Uploaded custom posters take top priority, followed by dedicated demo photography,
 * canonical category fallbacks, and finally the neutral venue default.
 */
export function getEventImage(
  event: Pick<EventDto, 'eventCode' | 'name' | 'category' | 'posterUrl'>
): EventImageAsset {
  const normalizedCode = event.eventCode.trim().toUpperCase();
  const normalizedCategory = event.category.trim().toLowerCase();
  const customPosterSrc = resolveApiAssetUrl(event.posterUrl);

  const src =
    customPosterSrc ??
    DEMO_EVENT_IMAGES[normalizedCode] ??
    CATEGORY_EVENT_IMAGES[normalizedCategory] ??
    defaultEventImage;

  const categoryLabel = normalizedCategory || 'event';

  return {
    src,
    alt: `${event.name} (${categoryLabel})`,
    categoryLabel,
  };
}
