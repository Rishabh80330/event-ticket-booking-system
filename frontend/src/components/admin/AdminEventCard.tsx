import { Calendar, MapPin, Pencil, Trash2, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { getEventCategoryConfig } from '../../constants/eventCategories';
import type { EventDto } from '../../types/api';
import { getEventImage } from '../../utils/eventImages';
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
  const CategoryIcon = categoryConfig.icon;
  const eventImage = getEventImage(event);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasImageError = failedSrc === eventImage.src;

  return (
    <article className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-white shadow-xs transition-shadow hover:shadow-md">
      <div className="flex flex-col lg:flex-row">
        <div className="aspect-[16/9] shrink-0 bg-[#F7F6FC] sm:aspect-[21/9] lg:aspect-auto lg:w-52">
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
              className="flex h-full min-h-[140px] w-full flex-col items-center justify-center gap-1.5 bg-[#F7F6FC] px-3 text-[#666477]"
            >
              <CategoryIcon className="h-6 w-6 text-[#6D35D4]" strokeWidth={1.6} aria-hidden="true" />
              <span className="text-xs font-medium capitalize">{eventImage.categoryLabel}</span>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-5 p-4 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${categoryConfig.badgeClassName}`}
              >
                {categoryConfig.label}
              </span>
              <span className="font-mono text-xs text-[#666477]">{event.eventCode}</span>
              <span className={`text-xs tabular-nums ${availability.className}`}>
                {availability.label}
              </span>
            </div>

            <h2 className="break-words text-lg font-bold text-[#171717]">{event.name}</h2>

            <dl className="grid grid-cols-1 gap-2 text-sm text-[#666477] sm:grid-cols-2 lg:gap-x-6">
              <div className="flex items-center gap-2">
                <Calendar
                  className="h-4 w-4 shrink-0 text-[#6D35D4]"
                  strokeWidth={1.85}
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
                <dd className="min-w-0 break-words">{event.venue}</dd>
              </div>

              <div className="flex items-center gap-2">
                <Users
                  className="h-4 w-4 shrink-0 text-[#666477]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <dt className="sr-only">Ticket price</dt>
                <dd className="font-bold tabular-nums text-[#171717]">
                  {formatCurrency(event.ticketPrice)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-4 border-t border-[#EAE7F0] pt-4 lg:min-w-[290px] lg:items-end lg:border-t-0 lg:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={anyMutationInFlight}
                aria-label={`Edit ${event.name}`}
                onClick={() => onEdit(event)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D5CFE3] bg-white px-3.5 py-1.5 text-sm font-medium text-[#171717] transition-colors hover:border-[#6D35D4] hover:bg-[#F7F6FC] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Pencil className="h-3.5 w-3.5 text-[#6D35D4]" strokeWidth={1.85} aria-hidden="true" />
                <span>Edit</span>
              </button>

              {!isConfirmingDelete ? (
                <button
                  type="button"
                  disabled={anyMutationInFlight}
                  aria-label={`Delete ${event.name}`}
                  onClick={() => onRequestDelete(event.id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                  <span>Delete</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-1.5">
                  <span className="text-xs font-semibold text-rose-800">Delete this event?</span>
                  <button
                    type="button"
                    disabled={anyMutationInFlight}
                    onClick={() => onConfirmDelete(event)}
                    className="rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
                  >
                    {isDeletingThis ? 'Deleting...' : 'Confirm delete'}
                  </button>
                  <button
                    type="button"
                    disabled={anyMutationInFlight}
                    onClick={onCancelDelete}
                    className="rounded-full border border-[#D5CFE3] bg-white px-3 py-1 text-xs font-medium text-[#171717] hover:bg-[#F7F6FC] disabled:opacity-50"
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
              <div className="min-w-[96px] flex-1 sm:flex-none">
                <label
                  htmlFor={`add-seats-${event.id}`}
                  className="block text-xs font-semibold text-[#666477]"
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
                  className="mt-1 w-full rounded-xl border border-[#D5CFE3] bg-white px-2.5 py-1.5 text-sm tabular-nums text-[#171717] focus:border-[#6D35D4] focus:outline-none focus:ring-2 focus:ring-[#6D35D4]/20 disabled:bg-[#F7F6FC] sm:w-28"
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
                className="inline-flex items-center rounded-full border border-[#D5CFE3] bg-white px-4 py-1.5 text-sm font-semibold text-[#6D35D4] transition-colors hover:border-[#6D35D4] hover:bg-[#F1EBFF] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isAddingSeatsThis ? 'Adding...' : 'Add seats'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </article>
  );
}
