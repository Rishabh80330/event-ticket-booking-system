import { Link } from 'react-router-dom';
import { EVENT_CATEGORIES } from '../../constants/eventCategories';
import type { EventDto } from '../../types/api';
import { countEventsByCategory } from '../../utils/homeCuration';

interface CategoryShelfProps {
  events: EventDto[];
}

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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {EVENT_CATEGORIES.map((category) => {
          const Icon = category.icon;
          const count = countByCategory[category.slug] ?? 0;
          const countText = `${count} ${count === 1 ? 'event' : 'events'}`;

          return (
            <Link
              key={category.slug}
              to={`/events?category=${encodeURIComponent(category.slug)}`}
              className="group flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-blue-300 hover:bg-blue-50/30"
            >
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${category.iconWrapperClassName}`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                  {category.pluralLabel}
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
