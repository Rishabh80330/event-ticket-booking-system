import type {
  AddSeatsRequest,
  DeleteEventResponse,
  EventDto,
  EventMutationPayload,
  EventMutationResponse,
  EventSearchParams,
  EventsResponse,
  UpdateEventPayload,
  UploadPosterResponse,
} from '../types/api';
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

export async function createEvent(payload: EventMutationPayload): Promise<EventDto> {
  const response = await apiClient.request<EventMutationResponse>('/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return response.event;
}

export async function updateEvent(
  eventId: string,
  payload: UpdateEventPayload
): Promise<EventDto> {
  const response = await apiClient.request<EventMutationResponse>(
    `/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
  return response.event;
}

export async function deleteEvent(eventId: string): Promise<DeleteEventResponse> {
  return apiClient.request<DeleteEventResponse>(`/events/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
  });
}

export async function addEventSeats(eventId: string, seats: number): Promise<EventDto> {
  const payload: AddSeatsRequest = { seats };
  const response = await apiClient.request<EventMutationResponse>(
    `/events/${encodeURIComponent(eventId)}/add-seats`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return response.event;
}

export interface UploadPosterOptions {
  onProgress?: (percent: number) => void;
}

export async function uploadEventPoster(
  file: File,
  options?: UploadPosterOptions
): Promise<UploadPosterResponse> {
  const formData = new FormData();
  formData.append('poster', file);

  options?.onProgress?.(20);
  const result = await apiClient.request<UploadPosterResponse>('/events/poster', {
    method: 'POST',
    body: formData,
  });
  options?.onProgress?.(100);

  return result;
}
