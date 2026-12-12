import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import type { EventDto } from '../../types/api';
import { EventCard, type EventCardAspectRatio } from '../events/EventCard';

interface EventShelfProps {
  headingId: string;
  title: string;
  subtitle: string;
  events: EventDto[];
  viewAllTo?: string;
  variant?: 'grid' | 'carousel';
  cardAspect?: EventCardAspectRatio;
  badgeText?: string;
}

export function EventShelf({
  headingId,
  title,
  subtitle,
  events,
  viewAllTo,
  variant = 'grid',
  cardAspect = 'landscape',
  badgeText,
}: EventShelfProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const handleScroll = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track || typeof track.scrollBy !== 'function') {
      return;
    }
    const scrollStep = cardAspect === 'portrait' ? 280 : 350;
    track.scrollBy({ left: direction * scrollStep, behavior: 'smooth' });
  };

  const itemWidthClass =
    cardAspect === 'portrait'
      ? 'w-[196px] min-[375px]:w-[220px] shrink-0 snap-start sm:w-[244px]'
      : 'w-[244px] min-[375px]:w-[276px] shrink-0 snap-start sm:w-[336px]';

  return (
    <section aria-labelledby={headingId} className="relative w-full min-w-0 space-y-4 overflow-x-clip">
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              id={headingId}
              className="text-xl font-bold tracking-tight text-[#171717] sm:text-2xl"
            >
              {title}
            </h2>
            {badgeText && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {badgeText}
              </span>
            )}
          </div>
          <p className="text-sm text-[#666477]">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          {variant === 'carousel' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={`Scroll ${title} left`}
                onClick={() => handleScroll(-1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE7F0] bg-white text-[#171717] shadow-xs transition-colors hover:border-[#6D35D4] hover:bg-[#F1EBFF] hover:text-[#6D35D4]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Scroll ${title} right`}
                onClick={() => handleScroll(1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#EAE7F0] bg-white text-[#171717] shadow-xs transition-colors hover:border-[#6D35D4] hover:bg-[#F1EBFF] hover:text-[#6D35D4]"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>
          )}

          {viewAllTo && (
            <Link
              to={viewAllTo}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold text-[#6D35D4] transition-colors hover:bg-[#F1EBFF] hover:text-[#5726B8]"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {variant === 'carousel' ? (
        <div
          ref={trackRef}
          data-carousel-track="true"
          className="carousel-track no-scrollbar relative flex w-full max-w-full min-w-0 snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:gap-5"
        >
          {events.map((event) => (
            <div key={event.id} className={itemWidthClass}>
              <EventCard event={event} headingLevel="h3" aspectRatio={cardAspect} />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} headingLevel="h3" aspectRatio={cardAspect} />
          ))}
        </div>
      )}
    </section>
  );
}
