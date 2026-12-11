import { RefreshCw, Ticket } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBooking, getMyBookings } from '../api/bookingsApi';
import { ApiError, getApiErrorMessage } from '../api/httpClient';
import { BookingCard } from '../components/bookings/BookingCard';
import { AppShell } from '../components/layout/AppShell';
import { AlertBanner } from '../components/ui/AlertBanner';
import type { BookingDto } from '../types/api';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelSuccess, setCancelSuccess] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const loadRequestIdRef = useRef(0);
  const cancellingInFlightRef = useRef<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchBookings = useCallback(async () => {
    const requestId = ++loadRequestIdRef.current;
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await getMyBookings();
      if (!isMountedRef.current || requestId !== loadRequestIdRef.current) {
        return;
      }
      setBookings(data);
    } catch (err) {
      if (!isMountedRef.current || requestId !== loadRequestIdRef.current) {
        return;
      }
      setLoadError(getApiErrorMessage(err, 'Unable to load your bookings. Please try again.'));
    } finally {
      if (isMountedRef.current && requestId === loadRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchBookings();
  }, [fetchBookings]);

  const handleCancelBooking = async (bookingId: string) => {
    if (cancellingInFlightRef.current !== null) {
      return;
    }

    cancellingInFlightRef.current = bookingId;
    ++loadRequestIdRef.current;
    setCancellingId(bookingId);
    setCancelError(null);
    setCancelSuccess(null);

    try {
      const result = await cancelBooking(bookingId);
      if (!isMountedRef.current) {
        return;
      }

      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? result.booking : item))
      );

      const seatWord = result.seatsAvailable === 1 ? 'seat' : 'seats';
      setCancelSuccess(
        `Booking cancelled. ${result.seatsAvailable} ${seatWord} now available for ${result.booking.eventSnapshot.name}.`
      );
    } catch (err) {
      if (!isMountedRef.current) {
        return;
      }

      setCancelError(getApiErrorMessage(err, 'Unable to cancel booking. Please try again.'));

      if (err instanceof ApiError && err.status === 409) {
        setBookings((prev) =>
          prev.map((item) =>
            item.id === bookingId
              ? {
                  ...item,
                  status: 'cancelled',
                }
              : item
          )
        );
      }
    } finally {
      cancellingInFlightRef.current = null;
      if (isMountedRef.current) {
        setCancellingId(null);
      }
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Bookings</h1>
            <p className="mt-1 text-sm text-slate-600">
              Review your reserved tickets, event details, and cancellation eligibility.
            </p>
          </div>
          {!isLoading && !loadError && bookings.length > 0 && (
            <Link
              to="/events"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Browse events
            </Link>
          )}
        </div>

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-600 shadow-xs"
          >
            Loading your bookings...
          </div>
        )}

        {!isLoading && loadError && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <AlertBanner variant="error" message={loadError} />
            <div>
              <button
                type="button"
                onClick={() => void fetchBookings()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Try again</span>
              </button>
            </div>
          </div>
        )}

        {!isLoading && !loadError && bookings.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500">
              <Ticket className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">No bookings yet</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              You have not reserved tickets for any upcoming events yet.
            </p>
            <Link
              to="/events"
              className="mt-5 inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              Browse events
            </Link>
          </div>
        )}

        {!isLoading && !loadError && bookings.length > 0 && (
          <div className="space-y-4">
            <AlertBanner variant="success" message={cancelSuccess} />
            <AlertBanner variant="error" message={cancelError} />

            <div className="space-y-4">
              {bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  isCancellingThis={cancellingId === booking.id}
                  anyCancelling={cancellingId !== null}
                  onCancel={(id) => void handleCancelBooking(id)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
