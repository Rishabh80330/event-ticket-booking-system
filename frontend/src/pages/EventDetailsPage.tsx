import { ArrowLeft, Calendar, Info, MapPin, RefreshCw, Users } from 'lucide-react';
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
  const isDemoListing = Boolean(event && event.eventCode.trim().toUpperCase().startsWith('DEMO-'));

  return (
    <AppShell>
      <div className="w-full min-w-0 space-y-5 sm:space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE7F0] bg-white px-3.5 py-1.5 text-sm font-medium text-[#171717] transition-colors hover:border-[#6D35D4]/45 hover:bg-[#F7F6FC] hover:text-[#6D35D4]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
            <span>All events</span>
          </Link>
        </div>

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-3xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center text-sm text-[#666477] shadow-xs"
          >
            Loading event details...
          </div>
        )}

        {!isLoading && loadError && (
          <div className="space-y-4 rounded-3xl border border-[#EAE7F0] bg-white p-6 shadow-xs">
            <AlertBanner variant="error" message={loadError} />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void syncEventFromUpcoming({ background: false })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#6D35D4] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#5726B8]"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                <span>Try again</span>
              </button>
              <Link
                to="/events"
                className="inline-flex items-center rounded-full border border-[#D5CFE3] bg-white px-5 py-2 text-sm font-medium text-[#171717] transition-colors hover:bg-[#F7F6FC]"
              >
                Back to events
              </Link>
            </div>
          </div>
        )}

        {!isLoading && !loadError && notFound && (
          <div className="rounded-3xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center shadow-xs">
            <h1 className="text-lg font-bold text-[#171717]">Event unavailable</h1>
            <p className="mt-2 text-sm text-[#666477]">
              This event was not found or is no longer available for upcoming ticket booking.
            </p>
            <Link
              to="/events"
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#6D35D4] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5726B8]"
            >
              Back to events
            </Link>
          </div>
        )}

        {!isLoading && !loadError && !notFound && event && eventImage && availability && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
            <div className="min-w-0 space-y-6 lg:col-span-7">
              <article className="overflow-hidden rounded-2xl border border-[#EAE7F0] bg-white shadow-sm sm:rounded-3xl">
                <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#EAE7F0] bg-[#F7F6FC]">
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
                      className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F7F6FC] px-4 text-center text-[#666477]"
                    >
                      {CategoryFallbackIcon && (
                        <CategoryFallbackIcon className="h-7 w-7 text-[#6D35D4]" strokeWidth={1.6} aria-hidden="true" />
                      )}
                      <span className="text-xs font-medium capitalize text-[#666477]">
                        {eventImage.categoryLabel}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-4 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${categoryConfig?.badgeClassName ?? 'border-[#EAE7F0] bg-[#F7F6FC] text-[#666477]'}`}
                      >
                        {CategoryFallbackIcon && (
                          <CategoryFallbackIcon className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                        )}
                        <span>{categoryConfig?.label ?? event.category}</span>
                      </span>
                      <span className="rounded-full bg-[#F7F6FC] px-3 py-1 font-mono text-xs text-[#666477]">
                        {event.eventCode}
                      </span>
                    </div>
                  </div>

                  <h1 className="mt-4 break-words text-xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                    {event.name}
                  </h1>

                  {isDemoListing && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.85} aria-hidden="true" />
                      <p>
                        <strong>Fictional demo showcase:</strong> This listing is created for
                        ticket-booking demonstration with real-time database inventory.
                      </p>
                    </div>
                  )}

                  <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[#EAE7F0] pt-6 text-sm text-[#666477] sm:grid-cols-2">
                    <div className="flex items-start gap-3 rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] p-4">
                      <Calendar
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#6D35D4]"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-[#666477]">
                          Date &amp; time
                        </dt>
                        <dd className="mt-0.5 font-semibold tabular-nums text-[#171717]">
                          {formatEventDateTime(event.dateTime)}
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] p-4">
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#6D35D4]"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <dt className="text-xs font-semibold uppercase tracking-wide text-[#666477]">
                          Venue
                        </dt>
                        <dd className="mt-0.5 break-words font-semibold text-[#171717]">
                          {event.venue}
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] p-4 sm:col-span-2">
                      <Users
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#6D35D4]"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-[#666477]">
                          Real-time availability
                        </dt>
                        <dd className={`mt-0.5 tabular-nums ${availability.className}`}>
                          {availability.label}
                        </dd>
                      </div>
                    </div>
                  </dl>
                </div>
              </article>
            </div>

            <div className="min-w-0 lg:sticky lg:top-32 lg:col-span-5">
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
