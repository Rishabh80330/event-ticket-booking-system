import type { EventDto, EventSearchParams, EventsResponse } from '../types/api';
import { apiClient } from './httpClient';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function normalizeDateFilter(value: string | undefined, boundary: 'start' | 'end'): string | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (DATE_ONLY_PATTERN.test(trimmed)) {
    return boundary === 'start' ? `${trimmed}T00:00:00.000Z` : `${trimmed}T23:59:59.999Z`;
  }

  return trimmed;
}

function appendTextParam(searchParams: URLSearchParams, key: string, value: string | undefined): void {
  const trimmed = value?.trim();
  if (trimmed) {
    searchParams.set(key, trimmed);
  }
}

function appendNumericParam(
  searchParams: URLSearchParams,
  key: string,
  value: string | number | undefined
): void {
  if (value === undefined) {
    return;
  }

  const normalized = typeof value === 'number' ? String(value) : value.trim();
  if (normalized.length > 0) {
    searchParams.set(key, normalized);
  }
}

export async function listUpcomingEvents(): Promise<EventDto[]> {
  const response = await apiClient.request<EventsResponse>('/events', {
    method: 'GET',
  });
  return response.events;
}

export async function searchEvents(params: EventSearchParams): Promise<EventDto[]> {
  const searchParams = new URLSearchParams();

  appendTextParam(searchParams, 'name', params.name);
  appendTextParam(searchParams, 'venue', params.venue);
  appendTextParam(searchParams, 'category', params.category?.toLowerCase());

  const startDate = normalizeDateFilter(params.startDate, 'start');
  if (startDate) {
    searchParams.set('startDate', startDate);
  }

  const endDate = normalizeDateFilter(params.endDate, 'end');
  if (endDate) {
    searchParams.set('endDate', endDate);
  }

  appendNumericParam(searchParams, 'minPrice', params.minPrice);
  appendNumericParam(searchParams, 'maxPrice', params.maxPrice);

  const query = searchParams.toString();
  const path = query ? `/events/search?${query}` : '/events/search';

  const response = await apiClient.request<EventsResponse>(path, {
    method: 'GET',
  });
  return response.events;
}
