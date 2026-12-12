import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { listUpcomingEvents } from '../api/eventsApi';
import { getApiErrorMessage } from '../api/httpClient';
import { CategoryDiscoverySection } from '../components/home/CategoryDiscoverySection';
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

  const {
    heroEvent,
    fillingFastEvents,
    featuredEvents,
    chronologicalUpcoming,
    movieEvents,
    comedyEvents,
    concertEvents,
    theatreEvents,
    sportsEvents,
    conferenceEvents,
  } = curateHomeEvents(events);

  return (
    <AppShell>
      <div className="w-full min-w-0 space-y-8 sm:space-y-12">
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-3xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center text-sm text-[#666477] shadow-xs"
          >
            Loading curated events...
          </div>
        )}

        {!isLoading && error && (
          <div className="space-y-4 rounded-3xl border border-[#EAE7F0] bg-[#F7F6FC] p-6 shadow-xs">
            <AlertBanner variant="error" message={error} />
            <button
              type="button"
              onClick={() => void loadUpcoming()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#6D35D4] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#5726B8]"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        )}

        {!isLoading && !error && (
          <>
            <HeroSpotlight event={heroEvent} />

            <CategoryShelf events={events} />

            {events.length > 0 && (
              <>
                {movieEvents.length > 0 && (
                  <EventShelf
                    headingId="now-showing-movies-heading"
                    title="Now Showing — Movies"
                    subtitle="Big-screen premieres and curated festival screenings in INR."
                    events={movieEvents}
                    viewAllTo="/events?category=movies"
                    variant="carousel"
                    cardAspect="portrait"
                  />
                )}

                {comedyEvents.length > 0 && (
                  <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] p-3.5 sm:rounded-3xl sm:p-7">
                    <EventShelf
                      headingId="comedy-shelf-heading"
                      title="Stand-up Comedy"
                      subtitle="Crowdwork rooms, theatre tours, and evening comedy specials."
                      events={comedyEvents}
                      viewAllTo="/events?category=comedy"
                      variant="carousel"
                    />
                  </div>
                )}

                {concertEvents.length > 0 && (
                  <EventShelf
                    headingId="concerts-shelf-heading"
                    title="Concerts & Live Music"
                    subtitle="Arena headliners, touring sets, and live stage performances."
                    events={concertEvents}
                    viewAllTo="/events?category=concert"
                    variant="carousel"
                  />
                )}

                {fillingFastEvents.length > 0 && (
                  <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] p-3.5 sm:rounded-3xl sm:p-7">
                    <EventShelf
                      headingId="filling-fast-heading"
                      title="Filling fast"
                      subtitle="Limited seats remaining across upcoming events."
                      events={fillingFastEvents}
                      viewAllTo="/events"
                      variant="carousel"
                      badgeText="Limited seats"
                    />
                  </div>
                )}

                <div className="space-y-6">
                  <CategoryDiscoverySection
                    headingId="theatre-discovery-heading"
                    categorySlug="theatre"
                    title="Theatre"
                    subtitle="Stage plays, dramatic recitals, and auditorium productions."
                    events={theatreEvents}
                  />
                  <CategoryDiscoverySection
                    headingId="sports-discovery-heading"
                    categorySlug="sports"
                    title="Sports"
                    subtitle="Leagues, tournaments, and stadium fixtures."
                    events={sportsEvents}
                  />
                  <CategoryDiscoverySection
                    headingId="conferences-discovery-heading"
                    categorySlug="conference"
                    title="Conferences"
                    subtitle="Tech summits, keynotes, talks, and workshops."
                    events={conferenceEvents}
                  />
                </div>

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
                  <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] p-3.5 sm:rounded-3xl sm:p-7">
                    <EventShelf
                      headingId="upcoming-events-heading"
                      title="Upcoming events"
                      subtitle="All scheduled upcoming events ordered chronologically."
                      events={chronologicalUpcoming}
                      viewAllTo="/events"
                    />
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
