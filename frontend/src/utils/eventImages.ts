import defaultEventImage from '../assets/events/default-event.jpg';
import demoConcert1 from '../assets/events/demo-concert-1.jpg';
import demoConcert2 from '../assets/events/demo-concert-2.jpg';
import demoConcert3 from '../assets/events/demo-concert-3.jpg';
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
};

const CATEGORY_EVENT_IMAGES: Record<string, string> = {
  concert: demoConcert2,
  theatre: demoConcert3,
  conference: defaultEventImage,
  sports: defaultEventImage,
};

/**
 * Resolves a locally bundled 16:9 image for an event card.
 * Demo event codes map explicitly to distinct stage photography without affecting future events,
 * which fall back cleanly by category and then to the neutral venue default.
 */
export function getEventImage(
  event: Pick<EventDto, 'eventCode' | 'name' | 'category'>
): EventImageAsset {
  const normalizedCode = event.eventCode.trim().toUpperCase();
  const normalizedCategory = event.category.trim().toLowerCase();

  const src =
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
