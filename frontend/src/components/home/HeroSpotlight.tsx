import { ArrowRight, Calendar, MapPin, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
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
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10"
      >
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Curated live experiences</span>
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Discover movies, stand-up comedy, concerts, theatre, and sports
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            Browse upcoming live events across India with transparent INR pricing and instant seat
            reservation. No upcoming events are scheduled right now.
          </p>
          <div className="pt-2">
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              <span>Explore events</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const isDemoListing = event.eventCode.trim().toUpperCase().startsWith('DEMO-');
  const availability = getEventAvailability(event);
  const hasImageError = failedSrc === eventImage.src;
  const primaryCtaLabel = availability.bookingDisabled ? 'View event details' : 'Book tickets';

  return (
    <section
      aria-label="Featured spotlight"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6 lg:p-10">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                Featured spotlight
              </span>
              {isDemoListing && (
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                  Fictional demo showcase
                </span>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Up next on EventEase
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">
                {event.name}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600">
                Reserve verified seats directly in INR with real-time availability updates.
              </p>
            </div>

            <dl className="space-y-2 pt-1 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <Calendar
                  className="h-4 w-4 shrink-0 text-slate-400"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <dt className="sr-only">Date and time</dt>
                <dd className="tabular-nums text-slate-800">
                  {formatEventDateTime(event.dateTime)}
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <MapPin
                  className="h-4 w-4 shrink-0 text-slate-400"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <dt className="sr-only">Venue</dt>
                <dd className="text-slate-800">{event.venue}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
            <div>
              <p className="text-xs text-slate-500">Tickets from</p>
              <div className="flex items-baseline gap-2.5">
                <span className="text-xl font-semibold tabular-nums text-slate-900">
                  {formatCurrency(event.ticketPrice)}
                </span>
                <span className={`text-xs tabular-nums ${availability.className}`}>
                  {availability.label}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={`/events/${event.id}`}
                state={{ event }}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link
                to="/events"
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Explore events
              </Link>
            </div>
          </div>
        </div>

        <div className="aspect-[16/9] border-t border-slate-100 bg-slate-100 lg:col-span-6 lg:aspect-auto lg:border-l lg:border-t-0">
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
              className="flex h-full min-h-[240px] w-full items-center justify-center bg-slate-100 px-6 text-sm font-medium capitalize text-slate-500"
            >
              {eventImage.categoryLabel}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
