import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EventDto } from '../../types/api';
import { EventCard } from '../events/EventCard';

interface EventShelfProps {
  headingId: string;
  title: string;
  subtitle: string;
  events: EventDto[];
  viewAllTo?: string;
}

export function EventShelf({ headingId, title, subtitle, events, viewAllTo }: EventShelfProps) {
  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id={headingId} className="text-xl font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>
        </div>

        {viewAllTo && (
          <Link
            to={viewAllTo}
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 transition-colors hover:text-blue-700"
          >
            <span>View all</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <EventCard key={event.id} event={event} headingLevel="h3" />
        ))}
      </div>
    </section>
  );
}
