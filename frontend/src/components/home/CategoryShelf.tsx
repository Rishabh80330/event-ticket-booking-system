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
    <section aria-labelledby="categories-heading" className="w-full min-w-0 space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id="categories-heading" className="text-xl font-bold tracking-tight text-[#171717] sm:text-2xl">
            Browse by category
          </h2>
          <p className="mt-1 text-sm text-[#666477]">
            Jump directly to upcoming movies, comedy, music, and live formats.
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
              className="group flex min-w-0 items-start gap-3.5 rounded-2xl border border-[#EAE7F0] bg-white p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6D35D4]/45 hover:bg-[#F7F6FC] hover:shadow-sm sm:p-4"
            >
              <span
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${category.iconWrapperClassName}`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <p className="text-sm font-semibold text-[#171717] group-hover:text-[#6D35D4]">
                    {category.pluralLabel}
                  </p>
                  <span className="rounded-full bg-[#F7F6FC] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[#666477] group-hover:bg-[#F1EBFF] group-hover:text-[#6D35D4]">
                    {countText}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#666477]">{category.description}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
