import { CalendarX2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { listUpcomingEvents, searchEvents } from '../api/eventsApi';
import { getApiErrorMessage } from '../api/httpClient';
import { EventCard } from '../components/events/EventCard';
import { EventFilters } from '../components/events/EventFilters';
import { AppShell } from '../components/layout/AppShell';
import { AlertBanner } from '../components/ui/AlertBanner';
import type { EventDto } from '../types/api';
import {
  EMPTY_EVENT_FILTERS,
  type EventFilterValues,
  hasAnyEventFilterValue,
  validateEventFilters,
} from '../utils/eventFilterValidation';

export default function EventsPage() {
  const [events, setEvents] = useState<EventDto[]>([]);
  const [filters, setFilters] = useState<EventFilterValues>(EMPTY_EVENT_FILTERS);
  const [activeFilters, setActiveFilters] = useState<EventFilterValues | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  const loadEvents = useCallback(async (appliedFilters: EventFilterValues | null) => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    setValidationError(null);

    try {
      const results = appliedFilters
        ? await searchEvents(appliedFilters)
        : await listUpcomingEvents();

      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }

      setEvents(results);
      setIsLoading(false);
    } catch (err) {
      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }

      setError(getApiErrorMessage(err, 'Failed to load upcoming events.'));
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void loadEvents(null);

    return () => {
      isMountedRef.current = false;
    };
  }, [loadEvents]);

  function handleFiltersChange(next: EventFilterValues) {
    setFilters(next);
    if (validationError) {
      setValidationError(null);
    }
  }

  function handleSearchSubmit() {
    const issue = validateEventFilters(filters);
    if (issue) {
      setValidationError(issue);
      return;
    }

    setValidationError(null);

    if (!hasAnyEventFilterValue(filters)) {
      if (activeFilters !== null || error !== null) {
        setActiveFilters(null);
        void loadEvents(null);
      }
      return;
    }

    const snapshot = { ...filters };
    setActiveFilters(snapshot);
    void loadEvents(snapshot);
  }

  function handleClearFilters() {
    const hasAppliedSearch = activeFilters !== null;
    const hasPendingError = error !== null;

    setFilters(EMPTY_EVENT_FILTERS);
    setValidationError(null);
    setActiveFilters(null);

    if (hasAppliedSearch || hasPendingError) {
      void loadEvents(null);
    }
  }

  function handleRetry() {
    void loadEvents(activeFilters);
  }

  const isFiltered = activeFilters !== null;
  const hasAnyActiveOrEntered = isFiltered || hasAnyEventFilterValue(filters);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Upcoming Events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse scheduled events, filter by date or price, and check seat availability.
          </p>
        </div>

        <EventFilters
          values={filters}
          isSearching={isLoading}
          hasActiveFilters={hasAnyActiveOrEntered}
          onChange={handleFiltersChange}
          onSubmit={handleSearchSubmit}
          onClear={handleClearFilters}
        />

        {validationError && <AlertBanner id="event-filter-error" message={validationError} />}

        {error && (
          <div className="space-y-3">
            <AlertBanner message={error} />
            <button
              type="button"
              onClick={handleRetry}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Try again
            </button>
          </div>
        )}

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-600"
          >
            Loading upcoming events...
          </div>
        )}

        {!isLoading && !error && events.length === 0 && (
          <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
            <CalendarX2
              className="mx-auto h-8 w-8 text-slate-400"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-medium text-slate-900">
              {isFiltered
                ? 'No events match your filters.'
                : 'No upcoming events are scheduled right now.'}
            </p>
            {isFiltered && (
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting your search criteria or clearing the filters above.
              </p>
            )}
          </div>
        )}

        {!isLoading && !error && events.length > 0 && (
          <section aria-label="Events list">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
