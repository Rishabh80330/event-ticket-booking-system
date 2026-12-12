import { Link } from 'react-router-dom';

interface BrandLogoProps {
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

const SIZE_CLASSES: Record<
  NonNullable<BrandLogoProps['size']>,
  { emblem: string; text: string; gap: string }
> = {
  sm: {
    emblem: 'h-7 w-7',
    text: 'text-[16px] font-bold tracking-[-0.025em]',
    gap: 'gap-2',
  },
  md: {
    emblem: 'h-7 w-7 sm:h-8 sm:w-8',
    text: 'text-[16px] sm:text-[18px] font-bold tracking-[-0.03em]',
    gap: 'gap-2 sm:gap-2.5',
  },
  lg: {
    emblem: 'h-12 w-12',
    text: 'text-2xl font-bold tracking-[-0.03em]',
    gap: 'gap-3',
  },
};

function BrandEmblem({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-xs ${className}`}
    >
      <path
        d="M4 8.5A3.5 3.5 0 0 1 7.5 5h17A3.5 3.5 0 0 1 28 8.5v4.2a3.3 3.3 0 0 0 0 6.6v4.2A3.5 3.5 0 0 1 24.5 27h-17A3.5 3.5 0 0 1 4 23.5v-4.2a3.3 3.3 0 0 0 0-6.6V8.5Z"
        fill="#171717"
      />
      <path
        d="M21 5h3.5A3.5 3.5 0 0 1 28 8.5v4.2a3.3 3.3 0 0 0 0 6.6v4.2A3.5 3.5 0 0 1 24.5 27H21V5Z"
        fill="#6D35D4"
      />
      <line
        x1="21"
        y1="8.5"
        x2="21"
        y2="23.5"
        stroke="#DDD6FE"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 3"
      />
      <path d="M9.75 11h8v2.35H12.1v1.6h4.85v2.2H12.1v1.7h5.75V21.2H9.75V11Z" fill="#FFFFFF" />
      <circle cx="24.5" cy="16" r="1.65" fill="#F59E0B" />
    </svg>
  );
}

function BrandLogoContent({
  size = 'md',
  showWordmark = true,
}: Omit<BrandLogoProps, 'interactive'>) {
  const tokens = SIZE_CLASSES[size];

  return (
    <span
      data-brand-logo="true"
      className={`inline-flex items-center text-[#171717] select-none ${tokens.gap}`}
    >
      <BrandEmblem className={tokens.emblem} />
      {showWordmark && (
        <span className="inline-flex items-baseline gap-1.5">
          <span className={`${tokens.text} text-[#171717]`}>EventEase</span>
        </span>
      )}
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
    <Link to="/" className="group inline-flex items-center focus-visible:rounded-md">
      <BrandLogoContent size={size} showWordmark={showWordmark} />
    </Link>
  );
}
