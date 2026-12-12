export type UserRole = 'user' | 'admin';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthSession {
  user: UserDto;
  token: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface RegisterResponse {
  user: UserDto;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: UserDto;
  token: string;
}

export interface ApiErrorPayload {
  message?: string;
}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  posterUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventsResponse {
  events: EventDto[];
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string | number;
  maxPrice?: string | number;
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface EventSnapshotDto {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  posterUrl?: string | null;
}

export interface BookingDto {
  id: string;
  user: string;
  event: string;
  eventSnapshot: EventSnapshotDto;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

export interface BookTicketsRequest {
  tickets: number;
}

export interface BookTicketsResponse {
  booking: BookingDto;
  seatsAvailable: number;
}

export interface MyBookingsResponse {
  bookings: BookingDto[];
}

export type CancelBookingResponse = BookTicketsResponse;

export interface EventMutationPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  posterUrl?: string | null;
}

export interface UploadPosterResponse {
  posterUrl: string;
}

export type UpdateEventPayload = Partial<EventMutationPayload>;

export interface EventMutationResponse {
  event: EventDto;
}

export interface DeleteEventResponse {
  message: string;
}

export interface AddSeatsRequest {
  seats: number;
}
