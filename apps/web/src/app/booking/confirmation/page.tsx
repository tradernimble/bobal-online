import Link from "next/link";
import { TicketQr } from "@/components/ticket-qr";
import { TicketSummary } from "@/components/ticket-summary";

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
  const details = await searchParams;
  const { bookingId, ticketReference, status, show, ticket, venue, showtime } = details;
  const confirmed = status === "confirmed";
  const canShare = Boolean(bookingId || ticketReference || show || ticket || venue || showtime);
  return (
    <main id="main-content" className="confirmation-page">
      <Link className="wordmark" href="/">bobal<span>.</span></Link>
      <section className="confirmation-card">
        <span className={`confirmation-mark ${confirmed ? "" : "pending"}`} aria-hidden="true">{confirmed ? "✓" : "…"}</span>
        <p className="eyebrow dark-eyebrow">{confirmed ? "BOOKING CONFIRMED" : "PAYMENT PROCESSING"}</p>
        <h1>{confirmed ? "You’re all set." : "We’re checking your booking."}</h1>
        <p>{confirmed ? "Your ticket is ready. Keep this reference handy when you arrive." : "Your payment is being confirmed. Check back shortly for your ticket details."}</p>
        <TicketSummary {...details} />
        {confirmed && canShare && <TicketQr details={details} />}
        <Link className="primary-button" href="/">Back to experiences</Link>
      </section>
    </main>
  );
}
