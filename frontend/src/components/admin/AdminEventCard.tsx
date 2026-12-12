import { Calendar, MapPin, Pencil, Trash2, Users } from 'lucide-react';
import type { FormEvent } from 'react';
import { getEventCategoryConfig } from '../../constants/eventCategories';
import type { EventDto } from '../../types/api';
import { formatCurrency, formatEventDateTime, getEventAvailability } from '../../utils/formatters';

interface AdminEventCardProps {
  event: EventDto;
  seatInputValue: string;
  isConfirmingDelete: boolean;
  isDeletingThis: boolean;
  isAddingSeatsThis: boolean;
  anyMutationInFlight: boolean;
  onEdit: (event: EventDto) => void;
  onRequestDelete: (eventId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (event: EventDto) => void;
  onSeatInputChange: (eventId: string, value: string) => void;
  onAddSeatsSubmit: (submitEvent: FormEvent<HTMLFormElement>, event: EventDto) => void;
}

export function AdminEventCard({
  event,
  seatInputValue,
  isConfirmingDelete,
  isDeletingThis,
  isAddingSeatsThis,
  anyMutationInFlight,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onSeatInputChange,
  onAddSeatsSubmit,
}: AdminEventCardProps) {
  const availability = getEventAvailability(event);
  const categoryConfig = getEventCategoryConfig(event.category);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${categoryConfig.badgeClassName}`}
            >
              {categoryConfig.label}
            </span>
            <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
            <span className={`text-xs tabular-nums ${availability.className}`}>
              {availability.label}
            </span>
          </div>

          <h2 className="text-lg font-semibold text-slate-900">{event.name}</h2>

          <dl className="grid grid-cols-1 gap-2.5 text-sm text-slate-600 sm:grid-cols-2 lg:gap-x-8">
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

            <div className="flex items-center gap-2">
              <Users
                className="h-4 w-4 shrink-0 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <dt className="sr-only">Ticket price</dt>
              <dd className="font-semibold tabular-nums text-slate-900">
                {formatCurrency(event.ticketPrice)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-100 pt-4 lg:min-w-[300px] lg:items-end lg:border-t-0 lg:pt-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={anyMutationInFlight}
              aria-label={`Edit ${event.name}`}
              onClick={() => onEdit(event)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Edit</span>
            </button>

            {!isConfirmingDelete ? (
              <button
                type="button"
                disabled={anyMutationInFlight}
                aria-label={`Delete ${event.name}`}
                onClick={() => onRequestDelete(event.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5">
                <span className="text-xs font-medium text-rose-800">Delete this event?</span>
                <button
                  type="button"
                  disabled={anyMutationInFlight}
                  onClick={() => onConfirmDelete(event)}
                  className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
                >
                  {isDeletingThis ? 'Deleting...' : 'Confirm delete'}
                </button>
                <button
                  type="button"
                  disabled={anyMutationInFlight}
                  onClick={onCancelDelete}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <form
            noValidate
            onSubmit={(submitEvent) => onAddSeatsSubmit(submitEvent, event)}
            className="flex w-full flex-wrap items-end gap-2 lg:justify-end"
          >
            <div>
              <label
                htmlFor={`add-seats-${event.id}`}
                className="block text-xs font-medium text-slate-600"
              >
                Seats to add
              </label>
              <input
                id={`add-seats-${event.id}`}
                type="number"
                min={1}
                step={1}
                value={seatInputValue}
                disabled={anyMutationInFlight}
                onChange={(e) => onSeatInputChange(event.id, e.target.value)}
                placeholder="e.g. 25"
                className="mt-1 w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
              />
            </div>

            <button
              type="submit"
              disabled={anyMutationInFlight}
              aria-label={
                isAddingSeatsThis
                  ? `Adding seats to ${event.name}`
                  : `Add seats to ${event.name}`
              }
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAddingSeatsThis ? 'Adding...' : 'Add seats'}
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}
