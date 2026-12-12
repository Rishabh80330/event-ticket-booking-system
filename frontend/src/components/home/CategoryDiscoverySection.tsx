import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getEventCategoryConfig } from '../../constants/eventCategories';
import type { EventDto } from '../../types/api';
import { getEventImage } from '../../utils/eventImages';
import { EventShelf } from './EventShelf';

interface CategoryDiscoverySectionProps {
  headingId: string;
  categorySlug: 'theatre' | 'sports' | 'conference';
  title: string;
  subtitle: string;
  events: EventDto[];
}

export function CategoryDiscoverySection({
  headingId,
  categorySlug,
  title,
  subtitle,
  events,
}: CategoryDiscoverySectionProps) {
  const categoryConfig = getEventCategoryConfig(categorySlug);
  const CategoryIcon = categoryConfig.icon;
  const viewAllPath = `/events?category=${encodeURIComponent(categorySlug)}`;

  if (events.length > 0) {
    return (
      <EventShelf
        headingId={headingId}
        title={title}
        subtitle={subtitle}
        events={events}
        viewAllTo={viewAllPath}
        variant="carousel"
      />
    );
  }

  const categoryArtwork = getEventImage({
    eventCode: `CAT-${categorySlug.toUpperCase()}`,
    name: title,
    category: categorySlug,
  });

  return (
    <section
      aria-labelledby={headingId}
      className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] shadow-xs"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 md:items-center">
        <div className="aspect-[16/9] min-w-0 bg-[#F1EBFF] md:col-span-4 md:aspect-auto md:h-full">
          <img
            src={categoryArtwork.src}
            alt={`${title} showcase`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="flex min-w-0 flex-col justify-between gap-4 p-4 sm:p-6 md:col-span-8 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${categoryConfig.badgeClassName}`}
              >
                <CategoryIcon className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>{categoryConfig.pluralLabel}</span>
              </span>
              <span className="text-xs font-medium tabular-nums text-[#666477]">
                0 scheduled
              </span>
            </div>

            <h2 id={headingId} className="text-xl font-bold tracking-tight text-[#171717]">
              {title}
            </h2>
            <p className="text-sm text-[#666477]">
              No upcoming {categoryConfig.pluralLabel.toLowerCase()} scheduled right now.{' '}
              {categoryConfig.description}.
            </p>
          </div>

          <Link
            to={viewAllPath}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D5CFE3] bg-white px-4 py-2 text-sm font-semibold text-[#171717] transition-colors hover:border-[#6D35D4] hover:text-[#6D35D4]"
          >
            <span>Explore {title}</span>
            <ArrowRight className="h-4 w-4 text-[#6D35D4]" strokeWidth={1.85} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
