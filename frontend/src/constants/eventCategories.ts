import {
  Clapperboard,
  Film,
  Mic,
  Music,
  Sparkles,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';

export const EVENT_CATEGORY_SLUGS = [
  'movies',
  'comedy',
  'concert',
  'theatre',
  'sports',
  'conference',
] as const;

export type EventCategorySlug = (typeof EVENT_CATEGORY_SLUGS)[number];

export interface EventCategoryConfig {
  slug: string;
  label: string;
  pluralLabel: string;
  description: string;
  badgeClassName: string;
  iconWrapperClassName: string;
  accentTextClassName: string;
  icon: LucideIcon;
}

export const EVENT_CATEGORIES: readonly EventCategoryConfig[] = [
  {
    slug: 'movies',
    label: 'Movies',
    pluralLabel: 'Movies',
    description: 'IMAX premieres, film festivals, and curated screenings',
    badgeClassName: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    iconWrapperClassName: 'border-indigo-200 bg-indigo-50 text-indigo-600',
    accentTextClassName: 'text-indigo-700',
    icon: Film,
  },
  {
    slug: 'comedy',
    label: 'Stand-up Comedy',
    pluralLabel: 'Stand-up Comedy',
    description: 'Stand-up specials, crowdwork rooms, and improv showcases',
    badgeClassName: 'border-amber-200 bg-amber-50 text-amber-800',
    iconWrapperClassName: 'border-amber-200 bg-amber-50 text-amber-600',
    accentTextClassName: 'text-amber-700',
    icon: Mic,
  },
  {
    slug: 'concert',
    label: 'Concert',
    pluralLabel: 'Concerts',
    description: 'Live music nights, arena tours, and acoustic sessions',
    badgeClassName: 'border-blue-200 bg-blue-50 text-blue-800',
    iconWrapperClassName: 'border-blue-200 bg-blue-50 text-blue-600',
    accentTextClassName: 'text-blue-700',
    icon: Music,
  },
  {
    slug: 'theatre',
    label: 'Theatre',
    pluralLabel: 'Theatre',
    description: 'Stage plays, musicals, and dramatic recitals',
    badgeClassName: 'border-rose-200 bg-rose-50 text-rose-800',
    iconWrapperClassName: 'border-rose-200 bg-rose-50 text-rose-600',
    accentTextClassName: 'text-rose-700',
    icon: Clapperboard,
  },
  {
    slug: 'sports',
    label: 'Sports',
    pluralLabel: 'Sports',
    description: 'Leagues, tournaments, and stadium fixtures',
    badgeClassName: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    iconWrapperClassName: 'border-emerald-200 bg-emerald-50 text-emerald-600',
    accentTextClassName: 'text-emerald-700',
    icon: Trophy,
  },
  {
    slug: 'conference',
    label: 'Conference',
    pluralLabel: 'Conferences',
    description: 'Summits, keynotes, talks, and workshops',
    badgeClassName: 'border-sky-200 bg-sky-50 text-sky-800',
    iconWrapperClassName: 'border-sky-200 bg-sky-50 text-sky-600',
    accentTextClassName: 'text-sky-700',
    icon: Users,
  },
];

const CATEGORY_MAP = new Map<string, EventCategoryConfig>(
  EVENT_CATEGORIES.map((category) => [category.slug, category])
);

export function getEventCategoryConfig(rawCategory: string): EventCategoryConfig {
  const normalized = rawCategory.trim().toLowerCase();
  const matched = CATEGORY_MAP.get(normalized);
  if (matched) {
    return matched;
  }

  return {
    slug: normalized || 'event',
    label: normalized || 'Event',
    pluralLabel: normalized || 'Events',
    description: 'Scheduled live experiences',
    badgeClassName: 'border-slate-200 bg-slate-50 text-slate-700',
    iconWrapperClassName: 'border-slate-200 bg-slate-50 text-slate-600',
    accentTextClassName: 'text-slate-700',
    icon: Sparkles,
  };
}
