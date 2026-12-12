import { Calendar, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import { getEventCategoryConfig } from '../../constants/eventCategories';
import type { EventDto } from '../../types/api';
import { getEventImage } from '../../utils/eventImages';
import { formatCurrency, formatEventDateTime, getEventAvailability } from '../../utils/formatters';

interface EventCardProps {
  event: EventDto;
  headingLevel?: 'h2' | 'h3';
}

const BOOK_BUTTON_CLASS =
  'rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500';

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

export function EventCard({ event, headingLevel = 'h2' }: EventCardProps) {
  const inRouter = useInRouterContext();
  const HeadingTag = headingLevel;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const eventImage = getEventImage(event);
  const categoryConfig = getEventCategoryConfig(event.category);
  const CategoryFallbackIcon = categoryConfig.icon;
  const hasImageError = failedSrc === eventImage.src;

  const availability = getEventAvailability(event);
  const { bookingDisabled } = availability;

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
      <div>
        <div className="aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
          {!hasImageError ? (
            <img
              src={eventImage.src}
              alt={eventImage.alt}
              loading="lazy"
              decoding="async"
              onError={() => setFailedSrc(eventImage.src)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              role="img"
              aria-label={eventImage.alt}
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-slate-100 px-4 text-center text-slate-500"
            >
              <CategoryFallbackIcon className="h-6 w-6 text-slate-400" strokeWidth={1.5} aria-hidden="true" />
              <span className="text-xs font-medium capitalize text-slate-500">
                {eventImage.categoryLabel}
              </span>
            </div>
          )}
        </div>

        <div className="p-5 pb-0">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${categoryConfig.badgeClassName}`}
            >
              {categoryConfig.label}
            </span>
            <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
          </div>

          <HeadingTag className="mt-3 text-base font-semibold leading-snug text-slate-900">
            {event.name}
          </HeadingTag>

          <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              <Calendar
                className="h-4 w-4 shrink-0 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <dt className="sr-only">Date and time</dt>
              <dd className="tabular-nums">{formatEventDateTime(event.dateTime)}</dd>
            </div>

            <div className="flex items-center gap-2">
              <MapPin
                className="h-4 w-4 shrink-0 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <dt className="sr-only">Venue</dt>
              <dd>{event.venue}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="p-5 pt-4">
        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <div>
            <p className="text-base font-semibold tabular-nums text-slate-900">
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
