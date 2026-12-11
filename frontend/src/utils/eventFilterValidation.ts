export interface EventFilterValues {
  name: string;
  venue: string;
  category: string;
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
}

export const EMPTY_EVENT_FILTERS: EventFilterValues = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function hasAnyEventFilterValue(values: EventFilterValues): boolean {
  return Object.values(values).some((entry) => entry.trim().length > 0);
}

function parseNonNegativePrice(raw: string, label: string): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {};
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { error: `${label} must be a non-negative number.` };
  }

  return { value: parsed };
}

export function validateEventFilters(values: EventFilterValues): string | null {
  const startRaw = values.startDate.trim();
  const endRaw = values.endDate.trim();

  if (startRaw && endRaw) {
    const startMs = new Date(startRaw).getTime();
    const endMs = new Date(endRaw).getTime();

    if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
      return 'Please enter valid start and end dates.';
    }

    if (startMs > endMs) {
      return 'Start date must not be after end date.';
    }
  }

  const minResult = parseNonNegativePrice(values.minPrice, 'Minimum price');
  if (minResult.error) {
    return minResult.error;
  }

  const maxResult = parseNonNegativePrice(values.maxPrice, 'Maximum price');
  if (maxResult.error) {
    return maxResult.error;
  }

  if (
    minResult.value !== undefined &&
    maxResult.value !== undefined &&
    minResult.value > maxResult.value
  ) {
    return 'Minimum price must not exceed maximum price.';
  }

  return null;
}
