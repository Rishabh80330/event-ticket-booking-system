import { Calendar, MapPin } from 'lucide-react';
import type { EventDto } from '../../types/api';
import { formatCurrency, formatEventDateTime, isEventStarted } from '../../utils/formatters';

interface EventCardProps {
  event: EventDto;
}

export function EventCard({ event }: EventCardProps) {
  const soldOut = event.seatsAvailable === 0;
  const started = isEventStarted(event.dateTime);
  const bookingDisabled = soldOut || started;

  const seatWord = event.seatsAvailable === 1 ? 'seat' : 'seats';
  let availabilityLabel = `${event.seatsAvailable} ${seatWord} left`;
  let availabilityClass = 'text-slate-600';

  if (soldOut) {
    availabilityLabel = 'Sold out';
    availabilityClass = 'font-medium text-rose-700';
  } else if (started) {
    availabilityLabel = 'Event started';
    availabilityClass = 'font-medium text-slate-500';
  } else if (event.seatsAvailable <= 10) {
    availabilityClass = 'font-medium text-amber-700';
  }

  return (
    <article className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
        </div>

        <h2 className="mt-3 text-base font-semibold leading-snug text-slate-900">{event.name}</h2>

        <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
            <dt className="sr-only">Date and time</dt>
            <dd className="tabular-nums">{formatEventDateTime(event.dateTime)}</dd>
          </div>

          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-base font-semibold tabular-nums text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </p>
          <p className={`text-xs tabular-nums ${availabilityClass}`}>{availabilityLabel}</p>
        </div>

        <button
          type="button"
          disabled={bookingDisabled}
          className="rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          Book
        </button>
      </div>
    </article>
  );
}
