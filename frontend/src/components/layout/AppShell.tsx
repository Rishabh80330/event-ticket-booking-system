import { LogOut, Ticket } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';

interface AppShellProps {
  children: ReactNode;
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? 'rounded-md bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700'
    : 'rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900';
}

export function AppShell({ children }: AppShellProps) {
  const { user, isAdmin, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <NavLink to="/events" className="inline-flex items-center gap-2 text-slate-900">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-blue-600">
                <Ticket className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight">EventEase</span>
            </NavLink>

            <nav aria-label="Primary" className="flex items-center gap-1">
              <NavLink to="/events" className={navLinkClass}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <span className="text-sm text-slate-600">
                {user.name}
                {isAdmin ? ' (Admin)' : ''}
              </span>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4 text-slate-500" strokeWidth={1.75} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
