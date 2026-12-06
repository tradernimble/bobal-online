import Link from "next/link";
import { TicketSummary } from "@/components/ticket-summary";

interface TicketPageProps {
  searchParams: Promise<{
    bookingId?: string;
    ticketReference?: string;
    show?: string;
    ticket?: string;
    quantity?: string;
    venue?: string;
    showtime?: string;
  }>;
}

export default async function TicketPage({ searchParams }: TicketPageProps) {
  const details = await searchParams;
  const hasTicket = Boolean(
    details.bookingId || details.ticketReference || details.show || details.ticket || details.venue || details.showtime,
  );

  return (
    <main id="main-content" className="confirmation-page">
      <Link className="wordmark" href="/">bobal<span>.</span></Link>
      <section className="confirmation-card">
        <p className="eyebrow dark-eyebrow">TICKET</p>
        <h1>{hasTicket ? "Booking details" : "Ticket not found"}</h1>
        <p>
          {hasTicket
            ? "These are the details for the scanned ticket. Keep them handy when you arrive."
            : "This link does not include a booking. Open the ticket QR from a confirmed booking."}
        </p>
        {hasTicket && <TicketSummary {...details} />}
        <Link className="primary-button" href="/">Back to experiences</Link>
      </section>
    </main>
  );
}
