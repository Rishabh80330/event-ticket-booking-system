import { Calendar, Clock, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getEventCategoryConfig } from '../../constants/eventCategories';
import type { BookingDto } from '../../types/api';
import { getEventImage } from '../../utils/eventImages';
import { formatCurrency, formatEventDateTime, isEventStarted } from '../../utils/formatters';

interface BookingCardProps {
  booking: BookingDto;
  isCancellingThis: boolean;
  anyCancelling: boolean;
  onCancel: (bookingId: string) => void;
}

function getStatusBadgeClass(status: BookingDto['status']): string {
  return status === 'confirmed'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
    : 'border-[#EAE7F0] bg-[#F7F6FC] text-[#666477]';
}

export function BookingCard({
  booking,
  isCancellingThis,
  anyCancelling,
  onCancel,
}: BookingCardProps) {
  const { eventSnapshot } = booking;
  const categoryConfig = getEventCategoryConfig(eventSnapshot.category);
  const CategoryIcon = categoryConfig.icon;
  const eventImage = getEventImage(eventSnapshot);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const hasImageError = failedImageSrc === eventImage.src;

  const eventStarted = isEventStarted(eventSnapshot.dateTime);
  const isConfirmed = booking.status === 'confirmed';
  const canCancel = isConfirmed && !eventStarted;
  const ticketWord = booking.tickets === 1 ? 'ticket' : 'tickets';

  return (
    <article className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-white shadow-xs transition-shadow hover:shadow-md">
      <div className="flex flex-col lg:flex-row">
        <div className="aspect-[16/9] shrink-0 bg-[#F7F6FC] sm:aspect-[21/9] lg:aspect-auto lg:w-56">
          {!hasImageError ? (
            <img
              src={eventImage.src}
              alt={eventImage.alt}
              loading="lazy"
              decoding="async"
              onError={() => setFailedImageSrc(eventImage.src)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              role="img"
              aria-label={eventImage.alt}
              className="flex h-full min-h-[140px] w-full flex-col items-center justify-center gap-1.5 bg-[#F7F6FC] px-3 text-[#666477]"
            >
              <CategoryIcon className="h-6 w-6 text-[#6D35D4]" strokeWidth={1.6} aria-hidden="true" />
              <span className="text-xs font-medium capitalize">{eventImage.categoryLabel}</span>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-5 p-4 sm:p-6 lg:flex-row lg:items-center">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getStatusBadgeClass(
                  booking.status
                )}`}
              >
                {booking.status}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${categoryConfig.badgeClassName}`}
              >
                {categoryConfig.label}
              </span>
              <span className="font-mono text-xs text-[#666477]">{eventSnapshot.eventCode}</span>
            </div>

            <h2 className="break-words text-lg font-bold text-[#171717]">{eventSnapshot.name}</h2>

            <dl className="grid grid-cols-1 gap-2 text-sm text-[#666477] sm:grid-cols-2 lg:gap-x-6">
              <div className="flex items-center gap-2">
                <Calendar
                  className="h-4 w-4 shrink-0 text-[#6D35D4]"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <dt className="sr-only">Event date</dt>
                <dd className="font-medium tabular-nums text-[#171717]">
                  {formatEventDateTime(eventSnapshot.dateTime)}
                </dd>
              </div>

              <div className="flex items-center gap-2">
                <MapPin
                  className="h-4 w-4 shrink-0 text-[#666477]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <dt className="sr-only">Venue</dt>
                <dd className="min-w-0 break-words">{eventSnapshot.venue}</dd>
              </div>

              <div className="flex items-center gap-2">
                <Clock
                  className="h-4 w-4 shrink-0 text-[#666477]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <dt className="sr-only">Booked date</dt>
                <dd className="tabular-nums">Booked on {formatEventDateTime(booking.bookedAt)}</dd>
              </div>

              {booking.cancelledAt && (
                <div className="text-xs text-[#666477] tabular-nums sm:col-span-2">
                  Cancelled on {formatEventDateTime(booking.cancelledAt)}
                </div>
              )}
            </dl>
          </div>

          <div className="flex flex-col gap-3 border-t border-dashed border-[#EAE7F0] pt-4 sm:flex-row sm:items-center sm:justify-between lg:min-w-[240px] lg:flex-col lg:items-end lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div className="lg:text-right">
              <p className="text-xl font-bold tabular-nums text-[#171717]">
                {formatCurrency(booking.totalPrice)}
              </p>
              <p className="text-sm font-medium text-[#666477] tabular-nums">
                {booking.tickets} {ticketWord}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!eventStarted && (
                <Link
                  to={`/events/${booking.event}`}
                  aria-label={`View event details for ${eventSnapshot.name}`}
                  className="inline-flex items-center rounded-full border border-[#D5CFE3] bg-white px-4 py-2 text-sm font-medium text-[#171717] transition-colors hover:border-[#6D35D4] hover:bg-[#F7F6FC]"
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
                  className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isCancellingThis ? 'Cancelling...' : 'Cancel booking'}
                </button>
              )}

              {isConfirmed && eventStarted && (
                <span className="text-xs font-medium text-[#666477]">
                  Event started — cancellation closed
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
