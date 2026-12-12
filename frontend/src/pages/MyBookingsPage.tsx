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

  const confirmedCount = bookings.filter((item) => item.status === 'confirmed').length;
  const cancelledCount = bookings.filter((item) => item.status === 'cancelled').length;

  return (
    <AppShell>
      <div className="w-full min-w-0 space-y-5 sm:space-y-6">
        <header className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] bg-gradient-to-br from-[#F7F6FC] via-[#F1EBFF]/60 to-[#FFFFFF] p-4 text-[#171717] shadow-xs sm:rounded-3xl sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6D35D4]/20 bg-[#F1EBFF] px-3 py-1 text-xs font-semibold text-[#6D35D4]">
                <Ticket className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Digital Ticket Pass</span>
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                My Bookings
              </h1>
              <p className="text-sm text-[#666477]">
                Review your reserved tickets, event details, and cancellation eligibility.
              </p>
            </div>

            {!isLoading && !loadError && bookings.length > 0 && (
              <Link
                to="/events"
                className="inline-flex items-center rounded-full border border-[#D5CFE3] bg-white px-5 py-2 text-sm font-medium text-[#171717] transition-colors hover:border-[#6D35D4]/45 hover:bg-[#F1EBFF]/50"
              >
                Browse events
              </Link>
            )}
          </div>
        </header>

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-3xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center text-sm text-[#666477] shadow-xs"
          >
            Loading your bookings...
          </div>
        )}

        {!isLoading && loadError && (
          <div className="space-y-4 rounded-3xl border border-[#EAE7F0] bg-white p-6 shadow-xs">
            <AlertBanner variant="error" message={loadError} />
            <div>
              <button
                type="button"
                onClick={() => void fetchBookings()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#6D35D4] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#5726B8]"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                <span>Try again</span>
              </button>
            </div>
          </div>
        )}

        {!isLoading && !loadError && bookings.length === 0 && (
          <div className="rounded-3xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center shadow-xs">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#EAE7F0] bg-white text-[#6D35D4]">
              <Ticket className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-[#171717]">No bookings yet</h2>
            <p className="mt-1.5 text-sm text-[#666477]">
              You have not reserved tickets for any upcoming events yet.
            </p>
            <Link
              to="/events"
              className="mt-5 inline-flex items-center rounded-full bg-[#6D35D4] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5726B8]"
            >
              Browse events
            </Link>
          </div>
        )}

        {!isLoading && !loadError && bookings.length > 0 && (
          <div className="space-y-5">
            <section
              aria-label="Booking summary"
              className="grid grid-cols-1 gap-4 sm:grid-cols-3"
            >
              <div className="rounded-2xl border border-[#EAE7F0] bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#666477]">
                  Total reservations
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#171717]">
                  {bookings.length}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                  Active passes
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-emerald-900">
                  {confirmedCount} confirmed
                </p>
              </div>
              <div className="rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#666477]">
                  Cancelled history
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#171717]">
                  {cancelledCount} cancelled
                </p>
              </div>
            </section>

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
