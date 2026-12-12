import { ArrowRight, Calendar, MapPin, Sparkles, Ticket } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getEventCategoryConfig } from '../../constants/eventCategories';
import type { EventDto } from '../../types/api';
import { getEventImage } from '../../utils/eventImages';
import { formatCurrency, formatEventDateTime, getEventAvailability } from '../../utils/formatters';

interface HeroSpotlightProps {
  event: EventDto | null;
}

export function HeroSpotlight({ event }: HeroSpotlightProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const eventImage = event ? getEventImage(event) : null;

  if (!event || !eventImage) {
    return (
      <section
        aria-label="Featured spotlight"
        className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] bg-gradient-to-br from-[#F7F6FC] via-[#F1EBFF]/75 to-[#FFFFFF] p-5 text-[#171717] shadow-sm sm:rounded-3xl sm:p-10 lg:p-12"
      >
        <div className="max-w-2xl space-y-4 sm:space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6D35D4]/20 bg-[#F1EBFF] px-3 py-1 text-xs font-semibold text-[#6D35D4]">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
            <span>Curated live experiences</span>
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#171717] break-words sm:text-4xl lg:text-5xl">
            Discover movies, stand-up comedy, concerts, theatre, and sports
          </h1>
          <p className="text-sm leading-relaxed text-[#666477] sm:text-base">
            Browse upcoming live events across India with transparent INR pricing and instant seat
            reservation. No upcoming events are scheduled right now.
          </p>
          <div className="pt-2">
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-full bg-[#6D35D4] px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8]"
            >
              <span>Explore events</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const isDemoListing = event.eventCode.trim().toUpperCase().startsWith('DEMO-');
  const availability = getEventAvailability(event);
  const categoryConfig = getEventCategoryConfig(event.category);
  const CategoryIcon = categoryConfig.icon;
  const hasImageError = failedSrc === eventImage.src;
  const primaryCtaLabel = availability.bookingDisabled ? 'View event details' : 'Book tickets';

  return (
    <section
      aria-label="Featured spotlight"
      className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] bg-gradient-to-br from-[#F7F6FC] via-[#F1EBFF]/60 to-[#FFFFFF] text-[#171717] shadow-sm sm:rounded-3xl"
    >
      <div className="grid grid-cols-1 items-center gap-5 p-4 sm:gap-6 sm:p-8 lg:grid-cols-12 lg:gap-10 lg:p-10">
        <div className="flex min-w-0 flex-col justify-between lg:col-span-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6D35D4]/20 bg-[#F1EBFF] px-3 py-1 text-xs font-semibold text-[#6D35D4]">
                <Ticket className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Featured spotlight</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${categoryConfig.badgeClassName}`}
              >
                <CategoryIcon className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>{categoryConfig.label}</span>
              </span>
              {isDemoListing && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                  Fictional demo showcase
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#6D35D4]">
                Up next on EventEase
              </p>
              <h1 className="text-xl font-bold tracking-tight text-[#171717] break-words sm:text-3xl lg:text-4xl">
                {event.name}
              </h1>
              <p className="text-sm leading-relaxed text-[#666477]">
                Reserve verified seats directly in INR with real-time availability updates.
              </p>
            </div>

            <dl className="space-y-2.5 pt-1 text-sm text-[#666477]">
              <div className="flex items-center gap-2.5">
                <Calendar
                  className="h-4 w-4 shrink-0 text-[#6D35D4]"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <dt className="sr-only">Date and time</dt>
                <dd className="font-medium tabular-nums text-[#171717]">
                  {formatEventDateTime(event.dateTime)}
                </dd>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin
                  className="h-4 w-4 shrink-0 text-[#6D35D4]"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <dt className="sr-only">Venue</dt>
                <dd className="min-w-0 break-words font-medium text-[#171717]">{event.venue}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#EAE7F0] pt-4 sm:mt-7 sm:pt-5">
            <div>
              <p className="text-xs font-medium text-[#666477]">Tickets from</p>
              <div className="mt-0.5 flex items-baseline gap-2.5">
                <span className="text-xl font-bold tabular-nums text-[#171717] sm:text-2xl">
                  {formatCurrency(event.ticketPrice)}
                </span>
                <span className={`text-xs tabular-nums ${availability.className}`}>
                  {availability.label}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <Link
                to={`/events/${event.id}`}
                state={{ event }}
                className="inline-flex items-center gap-2 rounded-full bg-[#6D35D4] px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8] sm:px-6 sm:py-2.5"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              </Link>
              <Link
                to="/events"
                className="inline-flex items-center rounded-full border border-[#D5CFE3] bg-white px-4 py-2 text-sm font-medium text-[#171717] transition-colors hover:border-[#6D35D4]/40 hover:bg-[#F1EBFF]/50 sm:px-5 sm:py-2.5"
              >
                Explore events
              </Link>
            </div>
          </div>
        </div>

        <div className="relative aspect-[16/10] w-full min-w-0 overflow-hidden rounded-xl border border-[#EAE7F0] bg-[#F1EBFF] shadow-md sm:rounded-2xl lg:col-span-6">
          {!hasImageError ? (
            <img
              src={eventImage.src}
              alt={eventImage.alt}
              onError={() => setFailedSrc(eventImage.src)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              role="img"
              aria-label={eventImage.alt}
              className="flex h-full min-h-[240px] w-full flex-col items-center justify-center gap-2 bg-[#F7F6FC] px-6 text-sm font-medium capitalize text-[#666477]"
            >
              <CategoryIcon className="h-7 w-7 text-[#6D35D4]" strokeWidth={1.6} aria-hidden="true" />
              <span>{eventImage.categoryLabel}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
