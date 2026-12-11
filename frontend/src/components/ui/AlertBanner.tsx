import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface AlertBannerProps {
  variant?: 'error' | 'success';
  message: string | null;
  id?: string;
}

export function AlertBanner({ variant = 'error', message, id }: AlertBannerProps) {
  if (!message) {
    return null;
  }

  const isError = variant === 'error';

  return (
    <div
      id={id}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={
        isError
          ? 'flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800'
          : 'flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800'
      }
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
      )}
      <span>{message}</span>
    </div>
  );
}
