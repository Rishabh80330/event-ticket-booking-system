import { ImagePlus, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { uploadEventPoster } from '../../api/eventsApi';
import { getApiErrorMessage, resolveApiAssetUrl } from '../../api/httpClient';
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
  | 'seatsAvailable'
  | 'poster';

const DATETIME_LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const WHOLE_INTEGER_PATTERN = /^\d+$/;
const MAX_POSTER_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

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

function validatePosterFile(file: File): string | null {
  if (file.size === 0) {
    return 'Selected poster file is empty.';
  }

  if (file.size > MAX_POSTER_BYTES) {
    return 'Poster file size must not exceed 5 MB.';
  }

  const dotIndex = file.name.lastIndexOf('.');
  const extension = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : '';
  const mimeType = file.type.trim().toLowerCase();

  const hasValidMime = mimeType.length > 0 && ALLOWED_MIME_TYPES.has(mimeType);
  const hasValidExtension = ALLOWED_EXTENSIONS.has(extension);

  if (mimeType.length > 0 && !hasValidMime) {
    return 'Unsupported poster format. Please choose a JPG, JPEG, PNG, or WebP image.';
  }

  if (!hasValidMime && !hasValidExtension) {
    return 'Unsupported poster format. Please choose a JPG, JPEG, PNG, or WebP image.';
  }

  return null;
}

const INPUT_CLASS =
  'mt-1 block w-full rounded-xl border border-[#D5CFE3] bg-white px-3 py-2 text-sm text-[#171717] placeholder:text-[#666477]/65 transition-colors focus:border-[#6D35D4] focus:outline-none focus:ring-2 focus:ring-[#6D35D4]/20 disabled:bg-[#F7F6FC]';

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
  const initialPosterUrl = initialEvent?.posterUrl ?? null;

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

  const [posterUrl, setPosterUrl] = useState<string | null>(initialPosterUrl);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isUploadingPoster, setIsUploadingPoster] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<AdminEventFormField | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);
  const uploadRequestIdRef = useRef(0);
  const localPreviewRef = useRef<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (localPreviewRef.current && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(localPreviewRef.current);
      }
    };
  }, []);

  const updateLocalPreview = (nextPreview: string | null) => {
    if (localPreviewRef.current && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(localPreviewRef.current);
    }
    localPreviewRef.current = nextPreview;
    setLocalPreviewUrl(nextPreview);
  };

  const clearFeedback = () => {
    setValidationError(null);
    setInvalidField(null);
    onClearServerError?.();
  };

  const failValidation = (field: AdminEventFormField, message: string) => {
    setInvalidField(field);
    setValidationError(message);
  };

  const processPosterFile = async (file: File | undefined | null) => {
    if (!file || isSubmitting) {
      return;
    }

    clearFeedback();
    const issue = validatePosterFile(file);
    if (issue) {
      failValidation('poster', issue);
      return;
    }

    const requestId = ++uploadRequestIdRef.current;
    const previewBlobUrl =
      typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
    updateLocalPreview(previewBlobUrl);
    setIsUploadingPoster(true);
    setUploadProgress(10);

    try {
      const result = await uploadEventPoster(file, {
        onProgress: (percent) => {
          if (isMountedRef.current && requestId === uploadRequestIdRef.current) {
            setUploadProgress(percent);
          }
        },
      });

      if (!isMountedRef.current || requestId !== uploadRequestIdRef.current) {
        return;
      }

      setPosterUrl(result.posterUrl);
      updateLocalPreview(null);
      setUploadProgress(100);
    } catch (err) {
      if (!isMountedRef.current || requestId !== uploadRequestIdRef.current) {
        return;
      }

      updateLocalPreview(null);
      setUploadProgress(0);
      failValidation('poster', getApiErrorMessage(err, 'Unable to upload event poster. Please try again.'));
    } finally {
      if (isMountedRef.current && requestId === uploadRequestIdRef.current) {
        setIsUploadingPoster(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    void processPosterFile(file);
  };

  const handleDropZoneDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isSubmitting && !isUploadingPoster) {
      setIsDraggingOver(true);
    }
  };

  const handleDropZoneDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingOver(false);
  };

  const handleDropZoneDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingOver(false);
    if (isSubmitting || isUploadingPoster) {
      return;
    }
    const file = event.dataTransfer?.files?.[0];
    void processPosterFile(file);
  };

  const handleRemovePoster = () => {
    ++uploadRequestIdRef.current;
    setIsUploadingPoster(false);
    setUploadProgress(0);
    updateLocalPreview(null);
    setPosterUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    clearFeedback();
  };

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (isSubmitting || isUploadingPoster) {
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

    const payload: EventMutationPayload = {
      eventCode: normalizedCode,
      name: normalizedName,
      venue: normalizedVenue,
      category: normalizedCategory,
      dateTime: parsedDate.toISOString(),
      ticketPrice: parsedPrice,
      seatsAvailable: parsedSeats,
    };

    if (mode === 'create') {
      if (posterUrl) {
        payload.posterUrl = posterUrl;
      }
    } else if (posterUrl !== initialPosterUrl) {
      payload.posterUrl = posterUrl;
    }

    onSubmit(payload);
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

  const resolvedPreviewSrc = localPreviewUrl ?? resolveApiAssetUrl(posterUrl);
  const isPosterRemovedInEdit = mode === 'edit' && initialPosterUrl !== null && posterUrl === null && !localPreviewUrl;

  const fieldA11y = (field: AdminEventFormField) => ({
    'aria-invalid': invalidField === field ? ('true' as const) : ('false' as const),
    'aria-describedby': invalidField === field && activeError ? FORM_ERROR_ID : undefined,
  });

  return (
    <section
      aria-label={heading}
      className="w-full min-w-0 rounded-2xl border border-[#EAE7F0] bg-white p-4 shadow-xs sm:rounded-3xl sm:p-6"
    >
      <div className="border-b border-[#EAE7F0] pb-4">
        <h2 className="text-lg font-bold text-[#171717]">{heading}</h2>
      </div>

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="admin-event-code" className="block text-xs font-semibold text-[#171717]">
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
            <label htmlFor="admin-event-name" className="block text-xs font-semibold text-[#171717]">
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
            <label
              htmlFor="admin-event-venue"
              className="block text-xs font-semibold text-[#171717]"
            >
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
              className="block text-xs font-semibold text-[#171717]"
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
              className="block text-xs font-semibold text-[#171717]"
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

          <div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2">
            <div>
              <label
                htmlFor="admin-event-price"
                className="block text-xs font-semibold text-[#171717]"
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
                className="block text-xs font-semibold text-[#171717]"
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

        <div>
          <label htmlFor="admin-event-poster" className="block text-xs font-semibold text-[#171717]">
            Event poster
          </label>
          <input
            ref={fileInputRef}
            id="admin-event-poster"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            disabled={isSubmitting || isUploadingPoster}
            onChange={handleFileInputChange}
            aria-invalid={invalidField === 'poster' ? 'true' : 'false'}
            aria-describedby={invalidField === 'poster' && activeError ? FORM_ERROR_ID : 'admin-event-poster-hint'}
            className="sr-only"
          />

          <div
            data-testid="poster-dropzone"
            onDragOver={handleDropZoneDragOver}
            onDragLeave={handleDropZoneDragLeave}
            onDrop={handleDropZoneDrop}
            className={`mt-1.5 rounded-2xl border-2 border-dashed p-4 transition-colors sm:p-5 ${
              isDraggingOver
                ? 'border-[#6D35D4] bg-[#F1EBFF]/75'
                : 'border-[#D5CFE3] bg-[#F7F6FC]'
            }`}
          >
            {resolvedPreviewSrc ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl border border-[#EAE7F0] bg-white sm:w-52">
                  <img
                    src={resolvedPreviewSrc}
                    alt="Event poster preview"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#171717]">
                      {isUploadingPoster ? 'Uploading event poster...' : 'Poster ready'}
                    </p>
                    <p id="admin-event-poster-hint" className="mt-0.5 text-xs text-[#666477]">
                      Drag and drop another JPG, JPEG, PNG, or WebP file (max 5 MB) or use the controls below.
                    </p>
                  </div>

                  {isUploadingPoster && (
                    <div className="space-y-1.5">
                      <div
                        role="progressbar"
                        aria-label="Poster upload progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={uploadProgress}
                        className="h-2 w-full overflow-hidden rounded-full bg-[#EAE7F0]"
                      >
                        <div
                          className="h-full rounded-full bg-[#6D35D4] transition-all duration-200"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isSubmitting || isUploadingPoster}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D5CFE3] bg-white px-4 py-1.5 text-xs font-semibold text-[#171717] transition-colors hover:border-[#6D35D4] hover:text-[#6D35D4] disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                      <span>Replace image</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting || isUploadingPoster}
                      onClick={handleRemovePoster}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                      <span>Remove image</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-3 text-center">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#EAE7F0] bg-white text-[#6D35D4] shadow-xs">
                  <UploadCloud className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#171717]">
                    Drag &amp; drop event poster here
                  </p>
                  <p id="admin-event-poster-hint" className="text-xs text-[#666477]">
                    {isPosterRemovedInEdit
                      ? 'Poster removed. Saving will restore category fallback artwork unless you upload a new poster.'
                      : 'Supports JPG, JPEG, PNG, and WebP up to 5 MB. Optional: falls back to category artwork.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSubmitting || isUploadingPoster}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D5CFE3] bg-white px-4 py-2 text-xs font-semibold text-[#6D35D4] shadow-xs transition-colors hover:border-[#6D35D4] hover:bg-[#F1EBFF] disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                  <span>Browse file</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <AlertBanner id={FORM_ERROR_ID} variant="error" message={activeError} />

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={isSubmitting || isUploadingPoster}
            onClick={onCancel}
            className="rounded-full border border-[#D5CFE3] bg-white px-5 py-2 text-sm font-medium text-[#171717] transition-colors hover:bg-[#F7F6FC] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || isUploadingPoster}
            className="rounded-full bg-[#6D35D4] px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </section>
  );
}
