import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { listUpcomingEvents } from '../api/eventsApi';
import { getApiErrorMessage } from '../api/httpClient';
import { CategoryShelf } from '../components/home/CategoryShelf';
import { EventShelf } from '../components/home/EventShelf';
import { HeroSpotlight } from '../components/home/HeroSpotlight';
import { AppShell } from '../components/layout/AppShell';
import { AlertBanner } from '../components/ui/AlertBanner';
import type { EventDto } from '../types/api';
import { curateHomeEvents } from '../utils/homeCuration';

export default function HomePage() {
  const [events, setEvents] = useState<EventDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadUpcoming = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const results = await listUpcomingEvents();
      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }
      setEvents(results);
    } catch (err) {
      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }
      setError(getApiErrorMessage(err, 'Unable to load upcoming events right now.'));
    } finally {
      if (isMountedRef.current && requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const { heroEvent, fillingFastEvents, featuredEvents, chronologicalUpcoming } =
    curateHomeEvents(events);

  return (
    <AppShell>
      <div className="space-y-10">
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-600 shadow-xs"
          >
            Loading curated events...
          </div>
        )}

        {!isLoading && error && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <AlertBanner variant="error" message={error} />
            <button
              type="button"
              onClick={() => void loadUpcoming()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        )}

        {!isLoading && !error && (
          <>
            <HeroSpotlight event={heroEvent} />

            <CategoryShelf events={events} />

            {fillingFastEvents.length > 0 && (
              <EventShelf
                headingId="filling-fast-heading"
                title="Filling fast"
                subtitle="Limited seats remaining across upcoming events."
                events={fillingFastEvents}
                viewAllTo="/events"
              />
            )}

            {featuredEvents.length > 0 && (
              <EventShelf
                headingId="featured-events-heading"
                title="Featured events"
                subtitle="Bookable experiences coming up soon on EventEase."
                events={featuredEvents}
                viewAllTo="/events"
              />
            )}

            {chronologicalUpcoming.length > 0 && (
              <EventShelf
                headingId="upcoming-events-heading"
                title="Upcoming events"
                subtitle="All scheduled upcoming events ordered chronologically."
                events={chronologicalUpcoming}
                viewAllTo="/events"
              />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
