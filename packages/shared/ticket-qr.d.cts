export interface TicketDetails {
  bookingId?: string;
  ticketReference?: string;
  show?: string;
  ticket?: string;
  quantity?: string;
  venue?: string;
  showtime?: string;
}

export function formatShowtime(showtime?: string): string | undefined;

export function ticketQrText(details: TicketDetails): string;
