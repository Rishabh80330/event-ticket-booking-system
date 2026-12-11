import { ArrowRight, CheckCircle2, Minus, Plus, Ticket } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { BookingDto, EventDto } from '../../types/api';
import { formatCurrency, formatEventDateTime, isEventStarted } from '../../utils/formatters';
import { AlertBanner } from '../ui/AlertBanner';

interface BookingSummaryPanelProps {
  event: EventDto;
  confirmedBooking: BookingDto | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onBook: (tickets: number) => void;
  onClearError?: () => void;
}

function parseQuantityInput(rawValue: string): number | null {
  const trimmed = rawValue.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) {
    return null;
  }

  return parsed;
}

export function BookingSummaryPanel({
  event,
  confirmedBooking,
  isSubmitting,
  errorMessage,
  onBook,
  onClearError,
}: BookingSummaryPanelProps) {
  const [quantityValue, setQuantityValue] = useState<string>('1');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setQuantityValue((prev) => {
      const parsed = parseQuantityInput(prev);
      if (parsed !== null && parsed > event.seatsAvailable && event.seatsAvailable > 0) {
        return String(event.seatsAvailable);
      }
      return prev;
    });
  }, [event.seatsAvailable]);

  if (confirmedBooking) {
    return (
      <section
        aria-label="Booking confirmation"
        className="rounded-xl border border-emerald-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
              {confirmedBooking.status}
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-slate-900">Booking confirmed</h2>
            <p className="mt-1 text-sm text-slate-600">
              Your seats are reserved. Keep your booking reference handy for event entry.
            </p>
          </div>
        </div>

        <dl className="mt-5 space-y-2.5 border-y border-slate-100 py-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Booking ID</dt>
            <dd className="font-mono text-xs font-medium text-slate-900">{confirmedBooking.id}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Event</dt>
            <dd className="text-right font-medium text-slate-900">
              {confirmedBooking.eventSnapshot.name}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Event code</dt>
            <dd className="font-mono text-xs text-slate-700">
              {confirmedBooking.eventSnapshot.eventCode}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Venue</dt>
            <dd className="text-right text-slate-700">{confirmedBooking.eventSnapshot.venue}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Event date</dt>
            <dd className="tabular-nums text-slate-700">
              {formatEventDateTime(confirmedBooking.eventSnapshot.dateTime)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Tickets</dt>
            <dd className="font-medium tabular-nums text-slate-900">{confirmedBooking.tickets}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Booked on</dt>
            <dd className="tabular-nums text-slate-700">
              {formatEventDateTime(confirmedBooking.bookedAt)}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">Total paid</span>
          <span className="text-lg font-semibold tabular-nums text-slate-900">
            {formatCurrency(confirmedBooking.totalPrice)}
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            to="/bookings"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <span>View my bookings</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link
            to="/events"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Browse events
          </Link>
        </div>
      </section>
    );
  }

  const soldOut = event.seatsAvailable === 0;
  const started = isEventStarted(event.dateTime);
  const bookingUnavailable = soldOut || started;

  const parsedQuantity = parseQuantityInput(quantityValue);
  const validDisplayQuantity =
    parsedQuantity !== null && parsedQuantity >= 1 ? parsedQuantity : 0;
  const estimatedTotal = Math.round(event.ticketPrice * validDisplayQuantity * 100) / 100;

  const canDecrement =
    !isSubmitting && !bookingUnavailable && parsedQuantity !== null && parsedQuantity > 1;
  const canIncrement =
    !isSubmitting &&
    !bookingUnavailable &&
    parsedQuantity !== null &&
    parsedQuantity < event.seatsAvailable;

  const handleStep = (delta: number) => {
    const base = parsedQuantity ?? 1;
    const next = Math.min(Math.max(1, base + delta), Math.max(1, event.seatsAvailable));
    setQuantityValue(String(next));
    setValidationError(null);
    onClearError?.();
  };

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (bookingUnavailable || isSubmitting) {
      return;
    }

    const quantity = parseQuantityInput(quantityValue);
    if (quantity === null || quantity < 1) {
      setValidationError('Please enter a positive whole number of at least 1 ticket.');
      return;
    }

    if (quantity > event.seatsAvailable) {
      setValidationError(
        `Ticket quantity must be between 1 and ${event.seatsAvailable} available seats.`
      );
      return;
    }

    setValidationError(null);
    onBook(quantity);
  };

  const activeError = validationError ?? errorMessage;
  const describedById = activeError ? 'booking-error-alert' : 'ticket-quantity-hint';
  const unavailableHeading = soldOut ? 'Sold out' : 'Event started — booking closed';
  const submitLabel = soldOut
    ? 'Sold out'
    : started
      ? 'Booking closed'
      : isSubmitting
        ? 'Confirming booking...'
        : 'Confirm booking';

  return (
    <section
      aria-label="Ticket booking summary"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Ticket price
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </p>
          <p className="text-xs text-slate-500">per ticket</p>
        </div>
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-blue-600">
          <Ticket className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </span>
      </div>

      {bookingUnavailable ? (
        <div className="mt-5 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <p className="font-medium text-slate-900">{unavailableHeading}</p>
            <p className="mt-1 text-slate-600">
              {soldOut
                ? 'All seats for this event have been reserved.'
                : 'Ticket booking closes once the scheduled event time has passed.'}
            </p>
          </div>
          <button
            type="button"
            disabled
            className="w-full cursor-not-allowed rounded-lg bg-slate-200 px-4 py-2.5 text-sm font-medium text-slate-500"
          >
            {submitLabel}
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="ticket-quantity"
              className="block text-sm font-medium text-slate-800"
            >
              Ticket quantity
            </label>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                disabled={!canDecrement}
                onClick={() => handleStep(-1)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">Decrease ticket quantity</span>
              </button>

              <input
                id="ticket-quantity"
                type="number"
                inputMode="numeric"
                min={1}
                max={event.seatsAvailable}
                step={1}
                value={quantityValue}
                disabled={isSubmitting}
                onChange={(changeEvent) => {
                  setQuantityValue(changeEvent.target.value);
                  setValidationError(null);
                  onClearError?.();
                }}
                aria-invalid={activeError ? 'true' : 'false'}
                aria-describedby={describedById}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-center text-sm font-medium tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
              />

              <button
                type="button"
                disabled={!canIncrement}
                onClick={() => handleStep(1)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only">Increase ticket quantity</span>
              </button>
            </div>
            <p id="ticket-quantity-hint" className="mt-1.5 text-xs text-slate-500 tabular-nums">
              Maximum {event.seatsAvailable} {event.seatsAvailable === 1 ? 'seat' : 'seats'}{' '}
              available
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>Tickets selected</span>
              <span className="tabular-nums">
                {validDisplayQuantity} × {formatCurrency(event.ticketPrice)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Total</span>
              <span className="text-base tabular-nums">{formatCurrency(estimatedTotal)}</span>
            </div>
          </div>

          <AlertBanner id="booking-error-alert" variant="error" message={activeError} />

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400"
          >
            {submitLabel}
          </button>
        </form>
      )}
    </section>
  );
}
