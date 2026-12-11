import { Link } from 'react-router-dom';

interface BrandLogoProps {
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, { box: string; icon: string; text: string }> = {
  sm: { box: 'h-7 w-7 rounded-md', icon: 'h-4 w-4', text: 'text-sm font-semibold tracking-tight' },
  md: { box: 'h-8 w-8 rounded-lg', icon: 'h-4 w-4', text: 'text-base font-semibold tracking-tight' },
  lg: { box: 'h-11 w-11 rounded-xl', icon: 'h-6 w-6', text: 'text-xl font-semibold tracking-tight' },
};

function BrandLogoContent({
  size = 'md',
  showWordmark = true,
}: Omit<BrandLogoProps, 'interactive'>) {
  const tokens = SIZE_CLASSES[size];

  return (
    <span data-brand-logo="true" className="inline-flex items-center gap-2.5 text-slate-900">
      <span
        className={`inline-flex items-center justify-center border border-slate-200 bg-white text-blue-600 shadow-xs ${tokens.box}`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={tokens.icon}
        >
          <path
            d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v2.25a2.25 2.25 0 0 0 0 4.5v2.25A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-2.25a2.25 2.25 0 0 0 0-4.5V7.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.25" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      </span>
      {showWordmark && <span className={tokens.text}>EventEase</span>}
    </span>
  );
}

export function BrandLogo({
  interactive = true,
  size = 'md',
  showWordmark = true,
}: BrandLogoProps) {
  if (!interactive) {
    return <BrandLogoContent size={size} showWordmark={showWordmark} />;
  }

  return (
    <Link to="/" className="inline-flex items-center focus-visible:rounded-md">
      <BrandLogoContent size={size} showWordmark={showWordmark} />
    </Link>
  );
}
