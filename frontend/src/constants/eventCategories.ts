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
  navLabel: string;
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
    navLabel: 'Movies',
    description: 'IMAX premieres, film festivals, and curated screenings',
    badgeClassName: 'border-violet-200 bg-[#F1EBFF] text-[#5726B8]',
    iconWrapperClassName: 'border-violet-200 bg-[#F1EBFF] text-[#6D35D4]',
    accentTextClassName: 'text-[#6D35D4]',
    icon: Film,
  },
  {
    slug: 'comedy',
    label: 'Stand-up Comedy',
    pluralLabel: 'Stand-up Comedy',
    navLabel: 'Comedy',
    description: 'Stand-up specials, crowdwork rooms, and improv showcases',
    badgeClassName: 'border-amber-200 bg-amber-50 text-amber-800',
    iconWrapperClassName: 'border-amber-200 bg-amber-50 text-amber-700',
    accentTextClassName: 'text-amber-800',
    icon: Mic,
  },
  {
    slug: 'concert',
    label: 'Concert',
    pluralLabel: 'Concerts',
    navLabel: 'Concerts',
    description: 'Live music nights, arena tours, and acoustic sessions',
    badgeClassName: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800',
    iconWrapperClassName: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700',
    accentTextClassName: 'text-fuchsia-800',
    icon: Music,
  },
  {
    slug: 'theatre',
    label: 'Theatre',
    pluralLabel: 'Theatre',
    navLabel: 'Theatre',
    description: 'Stage plays, musicals, and dramatic recitals',
    badgeClassName: 'border-rose-200 bg-rose-50 text-rose-800',
    iconWrapperClassName: 'border-rose-200 bg-rose-50 text-rose-700',
    accentTextClassName: 'text-rose-800',
    icon: Clapperboard,
  },
  {
    slug: 'sports',
    label: 'Sports',
    pluralLabel: 'Sports',
    navLabel: 'Sports',
    description: 'Leagues, tournaments, and stadium fixtures',
    badgeClassName: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    iconWrapperClassName: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    accentTextClassName: 'text-emerald-800',
    icon: Trophy,
  },
  {
    slug: 'conference',
    label: 'Conference',
    pluralLabel: 'Conferences',
    navLabel: 'Conferences',
    description: 'Summits, keynotes, talks, and workshops',
    badgeClassName: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    iconWrapperClassName: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    accentTextClassName: 'text-indigo-800',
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
    navLabel: normalized || 'Events',
    description: 'Scheduled live experiences',
    badgeClassName: 'border-slate-200 bg-[#F7F6FC] text-[#666477]',
    iconWrapperClassName: 'border-slate-200 bg-[#F7F6FC] text-[#666477]',
    accentTextClassName: 'text-[#171717]',
    icon: Sparkles,
  };
}
