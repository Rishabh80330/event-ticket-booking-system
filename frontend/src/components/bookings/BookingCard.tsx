import { Calendar, Clock, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getEventCategoryConfig } from '../../constants/eventCategories';
import type { BookingDto } from '../../types/api';
import { formatCurrency, formatEventDateTime, isEventStarted } from '../../utils/formatters';

interface BookingCardProps {
  booking: BookingDto;
  isCancellingThis: boolean;
  anyCancelling: boolean;
  onCancel: (bookingId: string) => void;
}

function getStatusBadgeClass(status: BookingDto['status']): string {
  return status === 'confirmed'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : 'border-slate-200 bg-slate-100 text-slate-600';
}

export function BookingCard({
  booking,
  isCancellingThis,
  anyCancelling,
  onCancel,
}: BookingCardProps) {
  const { eventSnapshot } = booking;
  const categoryConfig = getEventCategoryConfig(eventSnapshot.category);
  const eventStarted = isEventStarted(eventSnapshot.dateTime);
  const isConfirmed = booking.status === 'confirmed';
  const canCancel = isConfirmed && !eventStarted;
  const ticketWord = booking.tickets === 1 ? 'ticket' : 'tickets';

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium capitalize ${getStatusBadgeClass(
                booking.status
              )}`}
            >
              {booking.status}
            </span>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${categoryConfig.badgeClassName}`}
            >
              {categoryConfig.label}
            </span>
            <span className="font-mono text-xs text-slate-500">{eventSnapshot.eventCode}</span>
          </div>

          <h2 className="text-lg font-semibold text-slate-900">{eventSnapshot.name}</h2>

          <dl className="grid grid-cols-1 gap-2.5 text-sm text-slate-600 sm:grid-cols-2 lg:gap-x-8">
            <div className="flex items-center gap-2">
              <Calendar
                className="h-4 w-4 shrink-0 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <dt className="sr-only">Event date</dt>
              <dd className="tabular-nums">{formatEventDateTime(eventSnapshot.dateTime)}</dd>
            </div>

            <div className="flex items-center gap-2">
              <MapPin
                className="h-4 w-4 shrink-0 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <dt className="sr-only">Venue</dt>
              <dd>{eventSnapshot.venue}</dd>
            </div>

            <div className="flex items-center gap-2">
              <Clock
                className="h-4 w-4 shrink-0 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <dt className="sr-only">Booked date</dt>
              <dd className="tabular-nums">Booked on {formatEventDateTime(booking.bookedAt)}</dd>
            </div>

            {booking.cancelledAt && (
              <div className="text-xs text-slate-500 tabular-nums sm:col-span-2">
                Cancelled on {formatEventDateTime(booking.cancelledAt)}
              </div>
            )}
          </dl>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between lg:min-w-[260px] lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
          <div className="lg:text-right">
            <p className="text-lg font-semibold tabular-nums text-slate-900">
              {formatCurrency(booking.totalPrice)}
            </p>
            <p className="text-sm text-slate-600 tabular-nums">
              {booking.tickets} {ticketWord}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!eventStarted && (
              <Link
                to={`/events/${booking.event}`}
                aria-label={`View event details for ${eventSnapshot.name}`}
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                View event
              </Link>
            )}

            {canCancel && (
              <button
                type="button"
                disabled={anyCancelling}
                aria-label={
                  isCancellingThis
                    ? `Cancelling booking for ${eventSnapshot.name}`
                    : `Cancel booking for ${eventSnapshot.name}`
                }
                onClick={() => onCancel(booking.id)}
                className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isCancellingThis ? 'Cancelling...' : 'Cancel booking'}
              </button>
            )}

            {isConfirmed && eventStarted && (
              <span className="text-xs font-medium text-slate-500">
                Event started — cancellation closed
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
