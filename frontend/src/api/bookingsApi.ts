import type { BookTicketsRequest, BookTicketsResponse } from '../types/api';
import { apiClient } from './httpClient';

export async function bookEventTickets(
  eventId: string,
  tickets: number
): Promise<BookTicketsResponse> {
  const payload: BookTicketsRequest = { tickets };

  return apiClient.request<BookTicketsResponse>(`/events/${encodeURIComponent(eventId)}/book`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
