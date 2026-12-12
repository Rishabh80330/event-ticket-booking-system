import { ChevronDown, LogOut, MapPin, Menu, Search, User, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { EVENT_CATEGORIES } from '../../constants/eventCategories';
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
    ? 'rounded-full bg-[#F1EBFF] px-3.5 py-1.5 text-sm font-semibold text-[#6D35D4]'
    : 'rounded-full px-3.5 py-1.5 text-sm font-medium text-[#666477] transition-colors hover:bg-[#F7F6FC] hover:text-[#171717]';
}

function mobileNavLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? 'block rounded-xl bg-[#F1EBFF] px-3.5 py-2.5 text-sm font-semibold text-[#6D35D4]'
    : 'block rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#171717] transition-colors hover:bg-[#F7F6FC]';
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
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D35D4]"
          strokeWidth={1.9}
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
  const urlCategory = isEventsRoute ? (urlParams.get('category') ?? '').trim().toLowerCase() : '';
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
    <div className="flex min-h-screen w-full max-w-full flex-col bg-[#FFFFFF] text-[#171717]">
      <header className="sticky top-0 z-30 w-full min-w-0 border-b border-[#EAE7F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2.5 sm:gap-3 sm:py-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-5">
              <BrandLogo />

              <div className="relative hidden items-center sm:flex">
                <MapPin
                  className="pointer-events-none absolute left-3 h-4 w-4 text-[#6D35D4]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <label htmlFor="header-city-selector" className="sr-only">
                  Select city
                </label>
                <select
                  id="header-city-selector"
                  aria-label="Select city"
                  value={selectedCity}
                  onChange={handleCityChange}
                  className="appearance-none rounded-full border border-[#EAE7F0] bg-[#F7F6FC] py-1.5 pl-8 pr-8 text-sm font-medium text-[#171717] transition-colors hover:border-[#D5CFE3] focus:border-[#6D35D4] focus:bg-white focus:outline-none"
                >
                  <option value="">All Cities</option>
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#666477]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </div>

              <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
                {navItems.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.end} className={desktopNavLinkClass}>
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="flex min-w-0 shrink-0 items-center justify-end gap-1.5 sm:flex-1 sm:gap-3">
              <QuickSearchForm
                value={quickQuery}
                ariaLabel="Quick search events"
                onChange={setQuickQuery}
                onSubmit={handleQuickSearchSubmit}
                withIcon
                className="relative hidden w-full max-w-[280px] lg:block"
                inputClassName="w-full rounded-full border border-[#EAE7F0] bg-[#F7F6FC] py-2 pl-9 pr-4 text-sm text-[#171717] placeholder:text-[#666477] transition-colors hover:border-[#D5CFE3] focus:border-[#6D35D4] focus:bg-white focus:outline-none"
              />

              {user && (
                <span className="hidden items-center gap-1.5 rounded-full border border-[#EAE7F0] bg-[#F7F6FC] px-3 py-1.5 text-xs font-medium text-[#171717] sm:inline-flex">
                  <User className="h-3.5 w-3.5 text-[#6D35D4]" strokeWidth={1.9} aria-hidden="true" />
                  <span>
                    {user.name}
                    {isAdmin ? ' · Admin' : ''}
                  </span>
                </span>
              )}

              <button
                type="button"
                onClick={logout}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#EAE7F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#D5CFE3] hover:bg-[#F7F6FC] sm:px-3.5 sm:text-sm"
              >
                <LogOut className="h-3.5 w-3.5 text-[#666477] sm:h-4 sm:w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Sign out</span>
              </button>

              <button
                ref={mobileToggleButtonRef}
                type="button"
                aria-label="Toggle navigation menu"
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-navigation"
                onClick={() => setIsMobileMenuOpen((open) => !open)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EAE7F0] bg-white text-[#171717] transition-colors hover:bg-[#F7F6FC] md:hidden"
              >
                {isMobileMenuOpen ? (
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="w-full min-w-0 overflow-hidden border-t border-[#EAE7F0]/80 py-2">
            <nav
              aria-label="Event categories"
              className="no-scrollbar flex w-full max-w-full items-center gap-1.5 overflow-x-auto"
            >
              {EVENT_CATEGORIES.map((category) => {
                const Icon = category.icon;
                const isActiveCategory = isEventsRoute && urlCategory === category.slug;

                return (
                  <Link
                    key={category.slug}
                    to={`/events?category=${encodeURIComponent(category.slug)}`}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      isActiveCategory
                        ? 'border-[#6D35D4]/30 bg-[#F1EBFF] font-semibold text-[#6D35D4]'
                        : 'border-transparent bg-transparent text-[#666477] hover:bg-[#F7F6FC] hover:text-[#171717]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${isActiveCategory ? 'text-[#6D35D4]' : 'text-[#666477]'}`}
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    <span>{category.navLabel}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {isMobileMenuOpen && (
            <nav
              ref={mobileNavRef}
              id="mobile-navigation"
              aria-label="Mobile navigation"
              className="space-y-3 border-t border-[#EAE7F0] py-3.5 md:hidden"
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
                  className="w-full rounded-xl border border-[#D5CFE3] bg-[#F7F6FC] px-3 py-2 text-sm font-medium text-[#171717] focus:border-[#6D35D4] focus:bg-white focus:outline-none"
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
                withIcon
                className="relative lg:hidden"
                inputClassName="w-full rounded-xl border border-[#D5CFE3] bg-[#F7F6FC] py-2 pl-9 pr-3 text-sm text-[#171717] placeholder:text-[#666477] focus:border-[#6D35D4] focus:bg-white focus:outline-none"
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

      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>

      <Footer />
    </div>
  );
}
