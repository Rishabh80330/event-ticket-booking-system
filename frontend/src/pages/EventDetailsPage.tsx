import { ArrowLeft, Calendar, MapPin, RefreshCw, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { bookEventTickets } from '../api/bookingsApi';
import { listUpcomingEvents } from '../api/eventsApi';
import { ApiError, getApiErrorMessage } from '../api/httpClient';
import { BookingSummaryPanel } from '../components/bookings/BookingSummaryPanel';
import { AppShell } from '../components/layout/AppShell';
import { AlertBanner } from '../components/ui/AlertBanner';
import { getEventCategoryConfig } from '../constants/eventCategories';
import type { BookingDto, EventDto } from '../types/api';
import { getEventImage } from '../utils/eventImages';
import { formatEventDateTime, getEventAvailability, isEventStarted } from '../utils/formatters';

interface EventRouteState {
  event?: EventDto;
}

function getInitialRouteEvent(state: unknown, id: string | undefined): EventDto | null {
  if (!id || !state || typeof state !== 'object') {
    return null;
  }

  const candidate = (state as EventRouteState).event;
  if (!candidate || candidate.id !== id) {
    return null;
  }

  return candidate;
}

export default function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const initialRouteEvent = getInitialRouteEvent(location.state, id);

  const [event, setEvent] = useState<EventDto | null>(initialRouteEvent);
  const [isLoading, setIsLoading] = useState<boolean>(!initialRouteEvent);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);

  const [isBooking, setIsBooking] = useState<boolean>(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingDto | null>(null);

  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const bookingInFlightRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const syncEventFromUpcoming = useCallback(
    async (options: { background?: boolean; fallbackEvent?: EventDto | null } = {}) => {
      if (!id) {
        setIsLoading(false);
        setNotFound(true);
        return;
      }

      const requestId = ++requestIdRef.current;
      if (!options.background) {
        setIsLoading(true);
        setLoadError(null);
        setNotFound(false);
      }

      try {
        const events = await listUpcomingEvents();
        if (!isMountedRef.current || requestId !== requestIdRef.current) {
          return;
        }

        const matched = events.find((item) => item.id === id) ?? null;
        if (matched) {
          setEvent(matched);
          setNotFound(false);
          setLoadError(null);
        } else if (options.fallbackEvent && isEventStarted(options.fallbackEvent.dateTime)) {
          setEvent(options.fallbackEvent);
          setNotFound(false);
        } else if (!options.background) {
          setEvent(null);
          setNotFound(true);
        }
      } catch (err) {
        if (!isMountedRef.current || requestId !== requestIdRef.current) {
          return;
        }
        if (!options.background) {
          setLoadError(getApiErrorMessage(err, 'Unable to load event details. Please try again.'));
        }
      } finally {
        if (isMountedRef.current && requestId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [id]
  );

  useEffect(() => {
    const routeEvent = getInitialRouteEvent(location.state, id);
    bookingInFlightRef.current = false;
    setEvent(routeEvent);
    setFailedImageSrc(null);
    setConfirmedBooking(null);
    setBookingError(null);
    setLoadError(null);
    setNotFound(false);
    setIsLoading(!routeEvent);

    void syncEventFromUpcoming({
      background: Boolean(routeEvent),
      fallbackEvent: routeEvent,
    });
  }, [id, location.state, syncEventFromUpcoming]);

  const handleBookTickets = async (tickets: number) => {
    if (!event || bookingInFlightRef.current) {
      return;
    }

    bookingInFlightRef.current = true;
    const bookingRequestId = ++requestIdRef.current;
    setIsBooking(true);
    setBookingError(null);

    try {
      const result = await bookEventTickets(event.id, tickets);
      if (!isMountedRef.current || bookingRequestId !== requestIdRef.current) {
        return;
      }

      setConfirmedBooking(result.booking);
      setEvent((prev) => (prev ? { ...prev, seatsAvailable: result.seatsAvailable } : prev));
    } catch (err) {
      if (!isMountedRef.current || bookingRequestId !== requestIdRef.current) {
        return;
      }

      setBookingError(getApiErrorMessage(err, 'Unable to complete booking. Please try again.'));

      if (err instanceof ApiError && err.status === 409) {
        void syncEventFromUpcoming({ background: true, fallbackEvent: event });
      }
    } finally {
      bookingInFlightRef.current = false;
      if (isMountedRef.current && bookingRequestId === requestIdRef.current) {
        setIsBooking(false);
      }
    }
  };

  const eventImage = event ? getEventImage(event) : null;
  const categoryConfig = event ? getEventCategoryConfig(event.category) : null;
  const CategoryFallbackIcon = categoryConfig?.icon;
  const hasImageError = Boolean(eventImage && failedImageSrc === eventImage.src);
  const availability = event ? getEventAvailability(event) : null;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>All events</span>
          </Link>
        </div>

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-600 shadow-xs"
          >
            Loading event details...
          </div>
        )}

        {!isLoading && loadError && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <AlertBanner variant="error" message={loadError} />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void syncEventFromUpcoming({ background: false })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Try again</span>
              </button>
              <Link
                to="/events"
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Back to events
              </Link>
            </div>
          </div>
        )}

        {!isLoading && !loadError && notFound && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center shadow-xs">
            <h1 className="text-lg font-semibold text-slate-900">Event unavailable</h1>
            <p className="mt-2 text-sm text-slate-600">
              This event was not found or is no longer available for upcoming ticket booking.
            </p>
            <Link
              to="/events"
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              Back to events
            </Link>
          </div>
        )}

        {!isLoading && !loadError && !notFound && event && eventImage && availability && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
              <div className="aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                {!hasImageError ? (
                  <img
                    src={eventImage.src}
                    alt={eventImage.alt}
                    onError={() => setFailedImageSrc(eventImage.src)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={eventImage.alt}
                    className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-100 px-4 text-center text-slate-500"
                  >
                    {CategoryFallbackIcon && (
                      <CategoryFallbackIcon className="h-7 w-7 text-slate-400" strokeWidth={1.5} aria-hidden="true" />
                    )}
                    <span className="text-xs font-medium capitalize text-slate-500">
                      {eventImage.categoryLabel}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium ${categoryConfig?.badgeClassName ?? 'border-slate-200 bg-slate-50 text-slate-700'}`}
                  >
                    {categoryConfig?.label ?? event.category}
                  </span>
                  <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
                </div>

                <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                  {event.name}
                </h1>

                <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 text-sm text-slate-600 sm:grid-cols-2">
                  <div className="flex items-start gap-3">
                    <Calendar
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Date & time
                      </dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-slate-900">
                        {formatEventDateTime(event.dateTime)}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Venue
                      </dt>
                      <dd className="mt-0.5 font-medium text-slate-900">{event.venue}</dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Users
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Availability
                      </dt>
                      <dd className={`mt-0.5 tabular-nums ${availability.className}`}>
                        {availability.label}
                      </dd>
                    </div>
                  </div>
                </dl>
              </div>
            </article>

            <div className="lg:sticky lg:top-6 lg:col-span-5">
              <BookingSummaryPanel
                key={event.id}
                event={event}
                confirmedBooking={confirmedBooking}
                isSubmitting={isBooking}
                errorMessage={bookingError}
                onBook={handleBookTickets}
                onClearError={() => setBookingError(null)}
              />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
