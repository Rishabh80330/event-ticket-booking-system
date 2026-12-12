import { useState, type FormEvent } from 'react';
import { EVENT_CATEGORIES } from '../../constants/eventCategories';
import type { EventDto, EventMutationPayload } from '../../types/api';
import { AlertBanner } from '../ui/AlertBanner';

interface AdminEventFormProps {
  mode: 'create' | 'edit';
  initialEvent?: EventDto | null;
  isSubmitting: boolean;
  serverError: string | null;
  onSubmit: (payload: EventMutationPayload) => void;
  onCancel: () => void;
  onClearServerError?: () => void;
}

type AdminEventFormField =
  | 'eventCode'
  | 'name'
  | 'venue'
  | 'category'
  | 'dateTime'
  | 'ticketPrice'
  | 'seatsAvailable';

const DATETIME_LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const WHOLE_INTEGER_PATTERN = /^\d+$/;

function toDateTimeLocalValue(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const pad = (value: number) => String(value).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function parseDateTimeLocalInput(rawValue: string): Date | null {
  const trimmed = rawValue.trim();
  const match = DATETIME_LOCAL_PATTERN.exec(trimmed);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);

  const parsed = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day ||
    parsed.getHours() !== hours ||
    parsed.getMinutes() !== minutes
  ) {
    return null;
  }

  return parsed;
}

const INPUT_CLASS =
  'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50';

const FORM_ERROR_ID = 'admin-event-form-error';

export function AdminEventForm({
  mode,
  initialEvent,
  isSubmitting,
  serverError,
  onSubmit,
  onCancel,
  onClearServerError,
}: AdminEventFormProps) {
  const [eventCode, setEventCode] = useState(initialEvent?.eventCode ?? '');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? 'concert');
  const [dateTime, setDateTime] = useState(
    initialEvent ? toDateTimeLocalValue(initialEvent.dateTime) : ''
  );
  const [ticketPrice, setTicketPrice] = useState(
    initialEvent !== undefined && initialEvent !== null ? String(initialEvent.ticketPrice) : ''
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    initialEvent !== undefined && initialEvent !== null
      ? String(initialEvent.seatsAvailable)
      : ''
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<AdminEventFormField | null>(null);

  const clearFeedback = () => {
    setValidationError(null);
    setInvalidField(null);
    onClearServerError?.();
  };

  const failValidation = (field: AdminEventFormField, message: string) => {
    setInvalidField(field);
    setValidationError(message);
  };

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (isSubmitting) {
      return;
    }

    const normalizedCode = eventCode.trim().toUpperCase();
    const normalizedName = name.trim();
    const normalizedVenue = venue.trim();
    const normalizedCategory = category.trim().toLowerCase();

    if (!normalizedCode) {
      failValidation('eventCode', 'Event code is required.');
      return;
    }
    if (!normalizedName) {
      failValidation('name', 'Event name is required.');
      return;
    }
    if (!normalizedVenue) {
      failValidation('venue', 'Venue is required.');
      return;
    }
    if (!normalizedCategory) {
      failValidation('category', 'Category is required.');
      return;
    }

    const parsedDate = parseDateTimeLocalInput(dateTime);
    if (!parsedDate) {
      failValidation('dateTime', 'A valid future date & time is required.');
      return;
    }
    if (parsedDate.getTime() <= Date.now()) {
      failValidation('dateTime', 'Event date & time must be in the future.');
      return;
    }

    const parsedPrice = Number(ticketPrice);
    if (ticketPrice.trim() === '' || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      failValidation('ticketPrice', 'Ticket price must be a non-negative number.');
      return;
    }

    const trimmedSeats = seatsAvailable.trim();
    const parsedSeats = WHOLE_INTEGER_PATTERN.test(trimmedSeats) ? Number(trimmedSeats) : NaN;
    if (!Number.isSafeInteger(parsedSeats) || parsedSeats < 0) {
      failValidation('seatsAvailable', 'Seats available must be a non-negative whole integer.');
      return;
    }

    setInvalidField(null);
    setValidationError(null);
    onSubmit({
      eventCode: normalizedCode,
      name: normalizedName,
      venue: normalizedVenue,
      category: normalizedCategory,
      dateTime: parsedDate.toISOString(),
      ticketPrice: parsedPrice,
      seatsAvailable: parsedSeats,
    });
  };

  const activeError = validationError ?? serverError;
  const heading = mode === 'create' ? 'Create upcoming event' : 'Edit event details';
  const submitLabel =
    mode === 'create'
      ? isSubmitting
        ? 'Publishing event...'
        : 'Publish event'
      : isSubmitting
        ? 'Updating event...'
        : 'Update event';

  const fieldA11y = (field: AdminEventFormField) => ({
    'aria-invalid': invalidField === field ? ('true' as const) : ('false' as const),
    'aria-describedby': invalidField === field && activeError ? FORM_ERROR_ID : undefined,
  });

  return (
    <section
      aria-label={heading}
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-slate-900">{heading}</h2>
      </div>

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="admin-event-code" className="block text-xs font-medium text-slate-700">
              Event code
            </label>
            <input
              id="admin-event-code"
              type="text"
              value={eventCode}
              disabled={isSubmitting}
              onChange={(e) => {
                setEventCode(e.target.value);
                clearFeedback();
              }}
              placeholder="e.g. EVT-CONCERT-2027"
              className={INPUT_CLASS}
              {...fieldA11y('eventCode')}
            />
          </div>

          <div>
            <label htmlFor="admin-event-name" className="block text-xs font-medium text-slate-700">
              Event name
            </label>
            <input
              id="admin-event-name"
              type="text"
              value={name}
              disabled={isSubmitting}
              onChange={(e) => {
                setName(e.target.value);
                clearFeedback();
              }}
              placeholder="Event title"
              className={INPUT_CLASS}
              {...fieldA11y('name')}
            />
          </div>

          <div>
            <label htmlFor="admin-event-venue" className="block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="admin-event-venue"
              type="text"
              value={venue}
              disabled={isSubmitting}
              onChange={(e) => {
                setVenue(e.target.value);
                clearFeedback();
              }}
              placeholder="City arena or auditorium"
              className={INPUT_CLASS}
              {...fieldA11y('venue')}
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-category"
              className="block text-xs font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="admin-event-category"
              value={category}
              disabled={isSubmitting}
              onChange={(e) => {
                setCategory(e.target.value);
                clearFeedback();
              }}
              className={INPUT_CLASS}
              {...fieldA11y('category')}
            >
              {EVENT_CATEGORIES.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-event-datetime"
              className="block text-xs font-medium text-slate-700"
            >
              Date &amp; time
            </label>
            <input
              id="admin-event-datetime"
              type="datetime-local"
              value={dateTime}
              disabled={isSubmitting}
              onChange={(e) => {
                setDateTime(e.target.value);
                clearFeedback();
              }}
              className={INPUT_CLASS}
              {...fieldA11y('dateTime')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-event-price"
                className="block text-xs font-medium text-slate-700"
              >
                Ticket price (INR)
              </label>
              <input
                id="admin-event-price"
                type="number"
                min={0}
                step="0.01"
                value={ticketPrice}
                disabled={isSubmitting}
                onChange={(e) => {
                  setTicketPrice(e.target.value);
                  clearFeedback();
                }}
                placeholder="999"
                className={INPUT_CLASS}
                {...fieldA11y('ticketPrice')}
              />
            </div>

            <div>
              <label
                htmlFor="admin-event-seats"
                className="block text-xs font-medium text-slate-700"
              >
                Seats available
              </label>
              <input
                id="admin-event-seats"
                type="number"
                min={0}
                step={1}
                value={seatsAvailable}
                disabled={isSubmitting}
                onChange={(e) => {
                  setSeatsAvailable(e.target.value);
                  clearFeedback();
                }}
                placeholder="100"
                className={INPUT_CLASS}
                {...fieldA11y('seatsAvailable')}
              />
            </div>
          </div>
        </div>

        <AlertBanner id={FORM_ERROR_ID} variant="error" message={activeError} />

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </section>
  );
}
