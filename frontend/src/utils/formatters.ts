import type { EventDto } from '../types/api';

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatEventDateTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return dateTimeFormatter.format(parsed);
}

export function isEventStarted(isoDate: string, nowMs = Date.now()): boolean {
  const parsedMs = new Date(isoDate).getTime();
  return Number.isNaN(parsedMs) || parsedMs <= nowMs;
}

export interface EventAvailability {
  soldOut: boolean;
  started: boolean;
  bookingDisabled: boolean;
  label: string;
  className: string;
}

export function getEventAvailability(
  event: Pick<EventDto, 'seatsAvailable' | 'dateTime'>,
  nowMs = Date.now()
): EventAvailability {
  const soldOut = event.seatsAvailable === 0;
  const started = isEventStarted(event.dateTime, nowMs);
  const bookingDisabled = soldOut || started;

  if (soldOut) {
    return {
      soldOut,
      started,
      bookingDisabled,
      label: 'Sold out',
      className: 'font-medium text-rose-700',
    };
  }

  if (started) {
    return {
      soldOut,
      started,
      bookingDisabled,
      label: 'Event started',
      className: 'font-medium text-[#666477]',
    };
  }

  const seatWord = event.seatsAvailable === 1 ? 'seat' : 'seats';
  const className =
    event.seatsAvailable <= 10 ? 'font-medium text-amber-700' : 'font-medium text-slate-700';

  return {
    soldOut,
    started,
    bookingDisabled,
    label: `${event.seatsAvailable} ${seatWord} left`,
    className,
  };
}
