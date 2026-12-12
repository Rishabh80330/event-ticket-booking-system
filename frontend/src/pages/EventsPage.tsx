import { CalendarX2, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listUpcomingEvents, searchEvents } from '../api/eventsApi';
import { getApiErrorMessage } from '../api/httpClient';
import { EventCard } from '../components/events/EventCard';
import { EventFilters } from '../components/events/EventFilters';
import { AppShell } from '../components/layout/AppShell';
import { AlertBanner } from '../components/ui/AlertBanner';
import { EVENT_CATEGORIES } from '../constants/eventCategories';
import type { EventDto } from '../types/api';
import {
  EMPTY_EVENT_FILTERS,
  type EventFilterValues,
  hasAnyEventFilterValue,
  validateEventFilters,
} from '../utils/eventFilterValidation';

function buildFiltersFromSearchParams(searchParams: URLSearchParams): EventFilterValues {
  return {
    name: searchParams.get('name') ?? '',
    venue: searchParams.get('venue') ?? '',
    category: (searchParams.get('category') ?? '').trim().toLowerCase(),
    startDate: searchParams.get('startDate') ?? '',
    endDate: searchParams.get('endDate') ?? '',
    minPrice: searchParams.get('minPrice') ?? '',
    maxPrice: searchParams.get('maxPrice') ?? '',
  };
}

function buildSearchParamsFromFilters(filters: EventFilterValues): URLSearchParams {
  const next = new URLSearchParams();
  const entries: Array<[keyof EventFilterValues, string]> = [
    ['name', filters.name.trim()],
    ['venue', filters.venue.trim()],
    ['category', filters.category.trim().toLowerCase()],
    ['startDate', filters.startDate.trim()],
    ['endDate', filters.endDate.trim()],
    ['minPrice', filters.minPrice.trim()],
    ['maxPrice', filters.maxPrice.trim()],
  ];

  for (const [key, value] of entries) {
    if (value.length > 0) {
      next.set(key, value);
    }
  }

  return next;
}

export default function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchKey = searchParams.toString();

  const [events, setEvents] = useState<EventDto[]>([]);
  const [filters, setFilters] = useState<EventFilterValues>(() =>
    buildFiltersFromSearchParams(new URLSearchParams(searchKey))
  );
  const [activeFilters, setActiveFilters] = useState<EventFilterValues | null>(() => {
    const initial = buildFiltersFromSearchParams(new URLSearchParams(searchKey));
    return hasAnyEventFilterValue(initial) ? initial : null;
  });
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
    const urlFilters = buildFiltersFromSearchParams(new URLSearchParams(searchKey));
    setFilters(urlFilters);

    if (hasAnyEventFilterValue(urlFilters)) {
      const issue = validateEventFilters(urlFilters);
      if (issue) {
        setActiveFilters(null);
        setValidationError(issue);
        setIsLoading(false);
      } else {
        setActiveFilters(urlFilters);
        void loadEvents(urlFilters);
      }
    } else {
      setActiveFilters(null);
      void loadEvents(null);
    }

    return () => {
      isMountedRef.current = false;
    };
  }, [searchKey, loadEvents]);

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
      if (searchKey.length > 0) {
        setSearchParams({}, { replace: true });
        return;
      }
      if (activeFilters !== null || error !== null) {
        setActiveFilters(null);
        void loadEvents(null);
      }
      return;
    }

    const nextParams = buildSearchParamsFromFilters(filters);
    const nextKey = nextParams.toString();

    if (nextKey !== searchKey) {
      setSearchParams(nextParams, { replace: true });
      return;
    }

    const snapshot = { ...filters };
    setActiveFilters(snapshot);
    void loadEvents(snapshot);
  }

  function handleQuickCategorySelect(categorySlug: string) {
    const nextFilters: EventFilterValues = {
      ...filters,
      category: categorySlug,
    };
    setFilters(nextFilters);
    setValidationError(null);

    const nextParams = buildSearchParamsFromFilters(nextFilters);
    const nextKey = nextParams.toString();

    if (nextKey !== searchKey) {
      setSearchParams(nextParams, { replace: true });
      return;
    }

    const applied = hasAnyEventFilterValue(nextFilters) ? nextFilters : null;
    setActiveFilters(applied);
    void loadEvents(applied);
  }

  function handleClearFilters() {
    const hasAppliedSearch = activeFilters !== null;
    const hasPendingError = error !== null;
    const hasUrlQuery = searchKey.length > 0;

    setFilters(EMPTY_EVENT_FILTERS);
    setValidationError(null);
    setActiveFilters(null);

    if (hasUrlQuery) {
      setSearchParams({}, { replace: true });
      return;
    }

    if (hasAppliedSearch || hasPendingError) {
      void loadEvents(null);
    }
  }

  function handleRetry() {
    void loadEvents(activeFilters);
  }

  const isFiltered = activeFilters !== null;
  const hasAnyActiveOrEntered = isFiltered || hasAnyEventFilterValue(filters);
  const selectedQuickCategory = filters.category.trim().toLowerCase();

  return (
    <AppShell>
      <div className="w-full min-w-0 space-y-5 sm:space-y-6">
        <header className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] bg-gradient-to-br from-[#F7F6FC] via-[#F1EBFF]/60 to-[#FFFFFF] p-4 text-[#171717] shadow-xs sm:rounded-3xl sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6D35D4]/20 bg-[#F1EBFF] px-3 py-1 text-xs font-semibold text-[#6D35D4]">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Live Discovery Catalog</span>
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                Upcoming Events
              </h1>
              <p className="text-sm leading-relaxed text-[#666477]">
                Browse scheduled movies, stand-up comedy, live concerts, theatre, sports, and
                conferences with real-time seat availability.
              </p>
            </div>

            {!isLoading && !error && (
              <p className="inline-flex shrink-0 items-center rounded-full border border-[#EAE7F0] bg-white px-4 py-1.5 text-xs font-semibold tabular-nums text-[#171717] shadow-xs">
                Showing {events.length} upcoming {events.length === 1 ? 'event' : 'events'}
              </p>
            )}
          </div>
        </header>

        <nav
          title="Quick category filters"
          className="no-scrollbar flex w-full max-w-full min-w-0 items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            aria-pressed={selectedQuickCategory === ''}
            onClick={() => handleQuickCategorySelect('')}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${selectedQuickCategory === ''
              ? 'border-[#6D35D4] bg-[#6D35D4] text-white shadow-xs'
              : 'border-[#EAE7F0] bg-white text-[#171717] hover:border-[#6D35D4]/45 hover:bg-[#F7F6FC]'
              }`}
          >
            All events
          </button>

          {EVENT_CATEGORIES.map((category) => {
            const Icon = category.icon;
            const isSelected = selectedQuickCategory === category.slug;

            return (
              <button
                key={category.slug}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleQuickCategorySelect(category.slug)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${isSelected
                  ? 'border-[#6D35D4] bg-[#6D35D4] text-white shadow-xs'
                  : 'border-[#EAE7F0] bg-white text-[#171717] hover:border-[#6D35D4]/45 hover:bg-[#F7F6FC]'
                  }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                <span>{category.pluralLabel}</span>
              </button>
            );
          })}
        </nav>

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
          <div className="space-y-3 rounded-2xl border border-[#EAE7F0] bg-white p-6 shadow-xs">
            <AlertBanner message={error} />
            <button
              type="button"
              onClick={handleRetry}
              className="rounded-full border border-[#D5CFE3] bg-white px-4 py-2 text-sm font-medium text-[#171717] transition-colors hover:border-[#6D35D4] hover:bg-[#F7F6FC]"
            >
              Try again
            </button>
          </div>
        )}

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center text-sm text-[#666477] shadow-xs"
          >
            Loading upcoming events...
          </div>
        )}

        {!isLoading && !error && events.length === 0 && (
          <div className="rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center shadow-xs">
            <CalendarX2
              className="mx-auto h-8 w-8 text-[#6D35D4]"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-[#171717]">
              {isFiltered
                ? 'No events match your filters.'
                : 'No upcoming events are scheduled right now.'}
            </p>
            {isFiltered && (
              <p className="mt-1 text-xs text-[#666477]">
                Try adjusting your search criteria or clearing the filters above.
              </p>
            )}
          </div>
        )}

        {!isLoading && !error && events.length > 0 && (
          <section aria-label="Events list" className="w-full min-w-0">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  aspectRatio={selectedQuickCategory === 'movies' ? 'portrait' : 'landscape'}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
