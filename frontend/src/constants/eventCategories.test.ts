import { describe, expect, it } from 'vitest';
import {
  EVENT_CATEGORIES,
  EVENT_CATEGORY_SLUGS,
  getEventCategoryConfig,
  type EventCategorySlug,
} from './eventCategories';

const EXPECTED_SLUGS: readonly EventCategorySlug[] = [
  'movies',
  'comedy',
  'concert',
  'theatre',
  'sports',
  'conference',
];

describe('eventCategories (single source of truth)', () => {
  it('defines the six exact canonical category slugs in display order', () => {
    expect(EVENT_CATEGORY_SLUGS).toEqual(EXPECTED_SLUGS);
    expect(EVENT_CATEGORIES.map((category) => category.slug)).toEqual(EXPECTED_SLUGS);
  });

  it('provides human-readable labels, plural labels, descriptions, visual accents, and icons for every category', () => {
    const bySlug = new Map(EVENT_CATEGORIES.map((category) => [category.slug, category]));

    expect(bySlug.get('movies')).toMatchObject({
      slug: 'movies',
      label: 'Movies',
      pluralLabel: 'Movies',
    });
    expect(bySlug.get('comedy')).toMatchObject({
      slug: 'comedy',
      label: 'Stand-up Comedy',
      pluralLabel: 'Stand-up Comedy',
    });
    expect(bySlug.get('concert')).toMatchObject({
      slug: 'concert',
      label: 'Concert',
      pluralLabel: 'Concerts',
    });
    expect(bySlug.get('theatre')).toMatchObject({
      slug: 'theatre',
      label: 'Theatre',
      pluralLabel: 'Theatre',
    });
    expect(bySlug.get('sports')).toMatchObject({
      slug: 'sports',
      label: 'Sports',
      pluralLabel: 'Sports',
    });
    expect(bySlug.get('conference')).toMatchObject({
      slug: 'conference',
      label: 'Conference',
      pluralLabel: 'Conferences',
    });

    for (const category of EVENT_CATEGORIES) {
      expect(category.description.trim().length).toBeGreaterThan(10);
      expect(category.badgeClassName.trim().length).toBeGreaterThan(0);
      expect(category.iconWrapperClassName.trim().length).toBeGreaterThan(0);
      expect(category.icon).toBeDefined();
    }
  });

  it('resolves category config case-insensitively and returns a safe neutral fallback for unknown categories', () => {
    expect(getEventCategoryConfig(' MOVIES ').label).toBe('Movies');
    expect(getEventCategoryConfig('Comedy').label).toBe('Stand-up Comedy');

    const fallback = getEventCategoryConfig('workshop');
    expect(fallback.label).toBe('workshop');
    expect(fallback.badgeClassName).toContain('slate');
  });
});
