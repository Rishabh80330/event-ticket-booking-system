const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatEventDateTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return dateTimeFormatter.format(parsed);
}

export function isEventStarted(isoDate: string, nowMs = Date.now()): boolean {
  const parsedMs = new Date(isoDate).getTime();
  return Number.isNaN(parsedMs) || parsedMs <= nowMs;
}
