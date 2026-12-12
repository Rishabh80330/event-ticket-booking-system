import { Link } from 'react-router-dom';
import { BrandLogo } from '../branding/BrandLogo';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-2">
            <BrandLogo interactive={false} size="sm" />
            <p className="text-xs leading-relaxed text-slate-600">
              Curated movies, stand-up comedy, live concerts, theatre, sports, and conferences with
              transparent INR pricing and instant seat reservation.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-sm">
            <Link to="/" className="text-slate-600 transition-colors hover:text-slate-900">
              Platform home
            </Link>
            <Link to="/events" className="text-slate-600 transition-colors hover:text-slate-900">
              Event catalog
            </Link>
            <Link to="/bookings" className="text-slate-600 transition-colors hover:text-slate-900">
              Reservation history
            </Link>
          </nav>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-5 text-xs text-slate-500">
          Demo movies, stand-up comedy, and concerts are fictional showcase entries created for
          ticket-booking demonstration.
        </div>
      </div>
    </footer>
  );
}
