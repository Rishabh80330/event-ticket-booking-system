import { LogOut, MapPin, Menu, Search, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { BrandLogo } from '../branding/BrandLogo';
import { Footer } from './Footer';

interface AppShellProps {
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const CITIES = ['Delhi NCR', 'Mumbai', 'Bengaluru', 'Pune'] as const;

function buildNavItems(isAdmin: boolean): NavItem[] {
  const items: NavItem[] = [
    { to: '/', label: 'Home', end: true },
    { to: '/events', label: 'Events' },
    { to: '/bookings', label: 'My Bookings' },
  ];

  if (isAdmin) {
    items.push({ to: '/admin', label: 'Admin' });
  }

  return items;
}

function buildEventsFilterPath(paramKey: 'venue' | 'name', value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return '/events';
  }

  const params = new URLSearchParams({ [paramKey]: trimmed });
  return `/events?${params.toString()}`;
}

function desktopNavLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? 'rounded-md bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700'
    : 'rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900';
}

function mobileNavLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? 'block rounded-md bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700'
    : 'block rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900';
}

interface QuickSearchFormProps {
  value: string;
  ariaLabel: string;
  onChange: (next: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  className?: string;
  inputClassName: string;
  withIcon?: boolean;
}

function QuickSearchForm({
  value,
  ariaLabel,
  onChange,
  onSubmit,
  className,
  inputClassName,
  withIcon = false,
}: QuickSearchFormProps) {
  return (
    <form role="search" onSubmit={onSubmit} className={className}>
      {withIcon && (
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      )}
      <input
        type="search"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search events or venues..."
        className={inputClassName}
      />
    </form>
  );
}

export function AppShell({ children }: AppShellProps) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const urlParams = new URLSearchParams(location.search);
  const isEventsRoute = location.pathname === '/events';
  const urlVenue = isEventsRoute ? (urlParams.get('venue') ?? '') : '';
  const urlNameQuery = isEventsRoute ? (urlParams.get('name') ?? '') : '';
  const selectedCity = CITIES.includes(urlVenue as (typeof CITIES)[number]) ? urlVenue : '';

  const [quickQuery, setQuickQuery] = useState<string>(urlNameQuery);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  const mobileToggleButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);

  const navItems = buildNavItems(isAdmin);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setQuickQuery(urlNameQuery);
  }, [location.pathname, urlNameQuery]);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const focusWasInsideDrawer = Boolean(
          mobileNavRef.current?.contains(document.activeElement)
        );
        setIsMobileMenuOpen(false);
        if (focusWasInsideDrawer) {
          mobileToggleButtonRef.current?.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  const handleCityChange = (changeEvent: ChangeEvent<HTMLSelectElement>) => {
    setIsMobileMenuOpen(false);
    navigate(buildEventsFilterPath('venue', changeEvent.target.value));
  };

  const handleQuickSearchSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (!quickQuery.trim()) {
      return;
    }

    setIsMobileMenuOpen(false);
    navigate(buildEventsFilterPath('name', quickQuery));
  };

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF9] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-4 lg:gap-6">
              <BrandLogo />

              <div className="hidden items-center gap-1.5 sm:flex">
                <MapPin className="h-4 w-4 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
                <label htmlFor="header-city-selector" className="sr-only">
                  Select city
                </label>
                <select
                  id="header-city-selector"
                  aria-label="Select city"
                  value={selectedCity}
                  onChange={handleCityChange}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  <option value="">All Cities</option>
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
                {navItems.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.end} className={desktopNavLinkClass}>
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="flex flex-1 items-center justify-end gap-2.5 sm:gap-3">
              <QuickSearchForm
                value={quickQuery}
                ariaLabel="Quick search events"
                onChange={setQuickQuery}
                onSubmit={handleQuickSearchSubmit}
                withIcon
                className="relative hidden w-full max-w-[230px] lg:block"
                inputClassName="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />

              {user && (
                <span className="hidden text-sm text-slate-600 sm:inline">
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

              <button
                ref={mobileToggleButtonRef}
                type="button"
                aria-label="Toggle navigation menu"
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-navigation"
                onClick={() => setIsMobileMenuOpen((open) => !open)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 md:hidden"
              >
                {isMobileMenuOpen ? (
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {isMobileMenuOpen && (
            <nav
              ref={mobileNavRef}
              id="mobile-navigation"
              aria-label="Mobile navigation"
              className="space-y-3 border-t border-slate-100 py-3 md:hidden"
            >
              <div className="grid grid-cols-1 gap-2 sm:hidden">
                <label htmlFor="mobile-city-selector" className="sr-only">
                  Mobile select city
                </label>
                <select
                  id="mobile-city-selector"
                  aria-label="Mobile select city"
                  value={selectedCity}
                  onChange={handleCityChange}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  <option value="">All Cities</option>
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <QuickSearchForm
                value={quickQuery}
                ariaLabel="Mobile quick search"
                onChange={setQuickQuery}
                onSubmit={handleQuickSearchSubmit}
                className="lg:hidden"
                inputClassName="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />

              <div className="space-y-1">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={closeMobileMenu}
                    className={mobileNavLinkClass}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>

      <Footer />
    </div>
  );
}
