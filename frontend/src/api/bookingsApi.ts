import type {
  BookingDto,
  BookTicketsRequest,
  BookTicketsResponse,
  CancelBookingResponse,
  MyBookingsResponse,
} from '../types/api';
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

export async function getMyBookings(): Promise<BookingDto[]> {
  const response = await apiClient.request<MyBookingsResponse>('/bookings/me', {
    method: 'GET',
  });
  return response.bookings;
}

export async function cancelBooking(bookingId: string): Promise<CancelBookingResponse> {
  return apiClient.request<CancelBookingResponse>(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    {
      method: 'POST',
    }
  );
}
