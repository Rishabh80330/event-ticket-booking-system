import { Clapperboard, Flame, Music, Users, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EventDto } from '../../types/api';
import { countEventsByCategory } from '../../utils/homeCuration';

interface CategoryShelfProps {
  events: EventDto[];
}

interface CategoryItem {
  slug: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

const CATEGORIES: CategoryItem[] = [
  {
    slug: 'concert',
    label: 'Concerts',
    description: 'Live music nights and arena shows',
    icon: Music,
  },
  {
    slug: 'theatre',
    label: 'Theatre',
    description: 'Stage plays, musicals, and recitals',
    icon: Clapperboard,
  },
  {
    slug: 'sports',
    label: 'Sports',
    description: 'Tournaments and stadium fixtures',
    icon: Flame,
  },
  {
    slug: 'conference',
    label: 'Conferences',
    description: 'Summits, talks, and workshops',
    icon: Users,
  },
];

export function CategoryShelf({ events }: CategoryShelfProps) {
  const countByCategory = countEventsByCategory(events);

  return (
    <section aria-labelledby="categories-heading" className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="categories-heading" className="text-xl font-semibold tracking-tight text-slate-900">
            Browse by category
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Jump directly to upcoming live events by format.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CATEGORIES.map((category) => {
          const Icon = category.icon;
          const count = countByCategory[category.slug] ?? 0;
          const countText = `${count} ${count === 1 ? 'event' : 'events'}`;

          return (
            <Link
              key={category.slug}
              to={`/events?category=${encodeURIComponent(category.slug)}`}
              className="group flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-blue-300 hover:bg-blue-50/30"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-blue-600 transition-colors group-hover:border-blue-200 group-hover:bg-blue-50">
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                  {category.label}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">{category.description}</p>
                <p className="mt-1.5 text-xs font-medium tabular-nums text-slate-500">
                  {countText}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
