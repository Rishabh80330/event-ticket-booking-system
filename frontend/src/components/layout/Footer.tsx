import { ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EVENT_CATEGORIES } from '../../constants/eventCategories';
import { BrandLogo } from '../branding/BrandLogo';

export function Footer() {
  return (
    <footer className="w-full min-w-0 border-t border-[#EAE7F0] bg-[#F7F6FC]">
      <div className="mx-auto w-full max-w-7xl px-3 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          <div className="min-w-0 space-y-3 lg:col-span-4">
            <BrandLogo interactive={false} size="md" />
            <p className="max-w-sm text-sm leading-relaxed text-[#666477]">
              Curated movies, stand-up comedy, live concerts, theatre, sports, and conferences with
              transparent INR pricing and instant seat reservation.
            </p>
          </div>

          <div className="min-w-0 space-y-3 lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
              Categories
            </p>
            <nav
              aria-label="Footer browse formats"
              className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm"
            >
              {EVENT_CATEGORIES.map((category) => (
                <Link
                  key={category.slug}
                  to={`/events?category=${encodeURIComponent(category.slug)}`}
                  className="text-[#666477] transition-colors hover:text-[#6D35D4]"
                >
                  {category.navLabel}
                </Link>
              ))}
            </nav>
          </div>

          <div className="space-y-3 lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
              Explore
            </p>
            <nav aria-label="Footer navigation" className="flex flex-col gap-2 text-sm">
              <Link to="/" className="text-[#666477] transition-colors hover:text-[#6D35D4]">
                Platform home
              </Link>
              <Link to="/events" className="text-[#666477] transition-colors hover:text-[#6D35D4]">
                Event catalog
              </Link>
              <Link to="/bookings" className="text-[#666477] transition-colors hover:text-[#6D35D4]">
                Reservation history
              </Link>
            </nav>
          </div>

          <div className="space-y-3 lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
              Booking standards
            </p>
            <ul className="space-y-2 text-xs leading-relaxed text-[#666477]">
              <li className="flex items-center gap-2">
                <Ticket className="h-3.5 w-3.5 shrink-0 text-[#6D35D4]" strokeWidth={1.85} aria-hidden="true" />
                <span>Real-time seat counts and atomic booking</span>
              </li>
              <li className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#6D35D4]" strokeWidth={1.85} aria-hidden="true" />
                <span>Transparent INR pricing with zero hidden charges</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#6D35D4]" strokeWidth={1.85} aria-hidden="true" />
                <span>Pre-event booking cancellation &amp; seat release</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[#EAE7F0] pt-6 text-xs text-[#666477] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} EventEase. All rights reserved.</p>
          <p>
            Demo movies, stand-up comedy, and concerts are fictional showcase entries created for
            ticket-booking demonstration.
          </p>
        </div>
      </div>
    </footer>
  );
}
