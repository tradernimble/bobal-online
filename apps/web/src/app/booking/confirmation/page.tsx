import Link from "next/link";

interface ConfirmationPageProps {
  searchParams: Promise<{
    bookingId?: string;
    ticketReference?: string;
    status?: string;
    show?: string;
    ticket?: string;
    quantity?: string;
    venue?: string;
    showtime?: string;
  }>;
}

export default async function ConfirmationPage({ searchParams }: ConfirmationPageProps) {
  const { bookingId, ticketReference, status, show, ticket, quantity, venue, showtime } = await searchParams;
  const confirmed = status === "confirmed";
  const formattedShowtime = showtime
    ? new Date(showtime).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : undefined;
  return (
    <main id="main-content" className="confirmation-page">
      <Link className="wordmark" href="/">bobal<span>.</span></Link>
      <section className="confirmation-card">
        <span className={`confirmation-mark ${confirmed ? "" : "pending"}`} aria-hidden="true">{confirmed ? "✓" : "…"}</span>
        <p className="eyebrow dark-eyebrow">{confirmed ? "BOOKING CONFIRMED" : "PAYMENT PROCESSING"}</p>
        <h1>{confirmed ? "You’re all set." : "We’re checking your booking."}</h1>
        <p>{confirmed ? "Your ticket is ready. Keep this reference handy when you arrive." : "Your payment is being confirmed. Check back shortly for your ticket details."}</p>
        {(show || ticket || venue || formattedShowtime) && (
          <dl className="confirmation-details">
            {show && <div><dt>Experience</dt><dd>{show}</dd></div>}
            {ticket && <div><dt>Tickets</dt><dd>{ticket}{quantity ? ` × ${quantity}` : ""}</dd></div>}
            {venue && <div><dt>Venue</dt><dd>{venue}</dd></div>}
            {formattedShowtime && <div><dt>Date &amp; time</dt><dd>{formattedShowtime}</dd></div>}
          </dl>
        )}
        {ticketReference && <div className="ticket-reference"><span>Ticket reference</span><strong>{ticketReference}</strong></div>}
        {bookingId && <p className="booking-id">Booking ID: {bookingId}</p>}
        <Link className="primary-button" href="/">Back to experiences</Link>
      </section>
    </main>
  );
}
