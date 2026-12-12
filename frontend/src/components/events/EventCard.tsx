import { Calendar, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import { getEventCategoryConfig } from '../../constants/eventCategories';
import type { EventDto } from '../../types/api';
import { getEventImage } from '../../utils/eventImages';
import { formatCurrency, formatEventDateTime, getEventAvailability } from '../../utils/formatters';

export type EventCardAspectRatio = 'landscape' | 'portrait';

interface EventCardProps {
  event: EventDto;
  headingLevel?: 'h2' | 'h3';
  aspectRatio?: EventCardAspectRatio;
}

const BOOK_BUTTON_CLASS =
  'rounded-full bg-[#6D35D4] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8] disabled:cursor-not-allowed disabled:bg-[#EAE7F0] disabled:text-[#666477] disabled:shadow-none';

interface BookActionButtonProps {
  disabled: boolean;
  onClick?: () => void;
}

function BookActionButton({ disabled, onClick }: BookActionButtonProps) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={BOOK_BUTTON_CLASS}>
      Book
    </button>
  );
}

function RouterBookActionButton({ event, disabled }: { event: EventDto; disabled: boolean }) {
  const navigate = useNavigate();

  return (
    <BookActionButton
      disabled={disabled}
      onClick={() => navigate(`/events/${event.id}`, { state: { event } })}
    />
  );
}

export function EventCard({
  event,
  headingLevel = 'h2',
  aspectRatio = 'landscape',
}: EventCardProps) {
  const inRouter = useInRouterContext();
  const HeadingTag = headingLevel;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const eventImage = getEventImage(event);
  const categoryConfig = getEventCategoryConfig(event.category);
  const CategoryFallbackIcon = categoryConfig.icon;
  const hasImageError = failedSrc === eventImage.src;
  const isDemoListing = event.eventCode.trim().toUpperCase().startsWith('DEMO-');

  const availability = getEventAvailability(event);
  const { bookingDisabled } = availability;

  const mediaFrameClass = aspectRatio === 'portrait' ? 'aspect-[2/3]' : 'aspect-[16/9]';

  return (
    <article className="group relative flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#EAE7F0] bg-white shadow-[0_2px_10px_rgba(23,23,23,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6D35D4]/40 hover:shadow-[0_12px_28px_rgba(109,53,212,0.10)]">
      <div className="min-w-0">
        <div
          className={`relative ${mediaFrameClass} w-full overflow-hidden border-b border-[#EAE7F0] bg-[#F7F6FC]`}
        >
          {!hasImageError ? (
            <img
              src={eventImage.src}
              alt={eventImage.alt}
              loading="lazy"
              decoding="async"
              onError={() => setFailedSrc(eventImage.src)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              role="img"
              aria-label={eventImage.alt}
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#F7F6FC] px-4 text-center text-[#666477]"
            >
              <CategoryFallbackIcon className="h-6 w-6 text-[#6D35D4]" strokeWidth={1.6} aria-hidden="true" />
              <span className="text-xs font-medium capitalize text-[#666477]">
                {eventImage.categoryLabel}
              </span>
            </div>
          )}

          {isDemoListing && (
            <span className="absolute bottom-2.5 left-2.5 inline-flex items-center rounded-full border border-[#EAE7F0] bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#171717] shadow-xs">
              Fictional Demo
            </span>
          )}
        </div>

        <div className="p-4 pb-0 sm:p-5 sm:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${categoryConfig.badgeClassName}`}
            >
              {categoryConfig.label}
            </span>
            <code className="font-mono text-[11px] text-[#666477]">{event.eventCode}</code>
          </div>

          <HeadingTag className="mt-2.5 break-words text-base font-semibold leading-snug text-[#171717] transition-colors group-hover:text-[#6D35D4]">
            {event.name}
          </HeadingTag>

          <dl className="mt-3 space-y-1.5 text-sm text-[#666477]">
            <div className="flex items-center gap-2">
              <Calendar
                className="h-4 w-4 shrink-0 text-[#6D35D4]"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <dt className="sr-only">Date and time</dt>
              <dd className="font-medium tabular-nums text-[#171717]">
                {formatEventDateTime(event.dateTime)}
              </dd>
            </div>

            <div className="flex items-center gap-2">
              <MapPin
                className="h-4 w-4 shrink-0 text-[#666477]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <dt className="sr-only">Venue</dt>
              <dd className="line-clamp-1">{event.venue}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="p-4 pt-3.5 sm:p-5 sm:pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE7F0] pt-3.5 sm:pt-4">
          <div>
            <p className="text-base font-bold tabular-nums text-[#171717]">
              {formatCurrency(event.ticketPrice)}
            </p>
            <p className={`text-xs tabular-nums ${availability.className}`}>{availability.label}</p>
          </div>

          {inRouter ? (
            <RouterBookActionButton event={event} disabled={bookingDisabled} />
          ) : (
            <BookActionButton disabled={bookingDisabled} />
          )}
        </div>
      </div>
    </article>
  );
}
