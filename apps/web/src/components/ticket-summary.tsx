import { formatShowtime, type TicketDetails } from "@/lib/ticket-link";

export function TicketSummary(details: TicketDetails) {
  const formattedShowtime = formatShowtime(details.showtime);
  const hasDetails = Boolean(details.show || details.ticket || details.venue || formattedShowtime);
  return (
    <>
      {hasDetails && (
        <dl className="confirmation-details">
          {details.show && <div><dt>Experience</dt><dd>{details.show}</dd></div>}
          {details.ticket && <div><dt>Ticket type</dt><dd>{details.ticket}</dd></div>}
          {details.quantity && <div><dt>Quantity</dt><dd>{details.quantity}</dd></div>}
          {details.venue && <div><dt>Venue</dt><dd>{details.venue}</dd></div>}
          {formattedShowtime && <div><dt>Date &amp; time</dt><dd>{formattedShowtime}</dd></div>}
        </dl>
      )}
      {details.ticketReference && (
        <div className="ticket-reference">
          <span>Ticket reference</span>
          <strong>{details.ticketReference}</strong>
        </div>
      )}
      {details.bookingId && <p className="booking-id">Booking ID: {details.bookingId}</p>}
    </>
  );
}
