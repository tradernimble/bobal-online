"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  formatPaise,
  getCatalogShows,
  getMyTickets,
  readSession,
  showTitle,
  type CatalogShow,
  type MyTicket,
} from "@/lib/api";
import { formatShowDateLong, formatShowTimeRange } from "@/lib/show-time";
import {
  collapseTicketsByEvent,
  isPreviousTicket,
  nextUpcomingShowtime,
  upcomingCatalogShows,
} from "@/lib/ticket-groups";

export { collapseTicketsByEvent, isPreviousTicket, kolkataMinuteKey } from "@/lib/ticket-groups";

function ticketTitle(ticket: MyTicket) {
  return ticket.showtime?.show?.title ?? ticket.showtime?.show?.name ?? "Experience";
}

function ticketVenue(ticket: MyTicket) {
  return ticket.showtime?.show?.venue?.name ?? "Venue to be announced";
}

function confirmationHref(ticket: MyTicket) {
  const startsAt = ticket.showtime?.startsAt ?? "";
  const params = new URLSearchParams({
    bookingId: ticket.id,
    status: "confirmed",
    show: ticketTitle(ticket),
    ticket: ticket.ticketType?.name ?? "Ticket",
    quantity: String(ticket.quantity ?? ""),
    venue: ticket.showtime?.show?.venue?.name ?? "",
    showtime: startsAt,
  });
  if (ticket.ticketReference) params.set("ticketReference", ticket.ticketReference);
  return `/booking/confirmation?${params.toString()}`;
}

function showVenue(show: CatalogShow) {
  return show.venue?.name ?? show.venueName ?? show.location ?? "Venue to be announced";
}

function TicketGroup({ title, tickets, emptyLabel }: { title: string; tickets: MyTicket[]; emptyLabel: string }) {
  return (
    <section className="mt-8" aria-labelledby={`${title}-heading`}>
      <h2 id={`${title}-heading`} className="m-0 font-poppins text-2xl font-bold text-bobal-teal">
        {title}
      </h2>
      {tickets.length === 0 ? (
        <p className="mt-3 text-[#67756d]">{emptyLabel}</p>
      ) : (
        <ul className="mt-4 grid list-none gap-3 p-0">
          {tickets.map((ticket) => {
            const startsAt = ticket.showtime?.startsAt;
            const dateLabel = startsAt ? formatShowDateLong(startsAt) : "Date to be announced";
            const timeLabel = startsAt
              ? formatShowTimeRange(startsAt, ticket.showtime?.endsAt)
              : "Time not set";
            const price = ticket.totalPaise ?? ticket.ticketTotalPaise;
            return (
              <li key={ticket.id}>
                <Link
                  className="block rounded-bobal-card border border-[#dde3e4] bg-white px-5 py-4 hover:border-bobal-teal"
                  href={confirmationHref(ticket)}
                >
                  <p className="m-0 font-poppins text-lg font-bold text-bobal-ink">{ticketTitle(ticket)}</p>
                  <p className="m-0 mt-1 text-sm text-[#67756d]">{ticketVenue(ticket)}</p>
                  <p className="m-0 mt-2 font-poppins text-sm font-semibold text-bobal-ink">
                    {dateLabel}
                    {timeLabel ? ` · ${timeLabel}` : ""}
                  </p>
                  <p className="m-0 mt-2 text-sm text-[#40534b]">
                    {ticket.ticketType?.name ?? "Ticket"} · Qty {ticket.quantity ?? "—"} · {formatPaise(price)}
                  </p>
                  <p className="m-0 mt-2 font-poppins text-sm text-bobal-orange">
                    {ticket.ticketReference ? `Ticket reference ${ticket.ticketReference}` : "Ticket reference pending"}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function UpcomingCatalogGroup({ shows }: { shows: CatalogShow[] }) {
  return (
    <section className="mt-8" aria-labelledby="Upcoming-heading">
      <h2 id="Upcoming-heading" className="m-0 font-poppins text-2xl font-bold text-bobal-teal">
        Upcoming
      </h2>
      {shows.length === 0 ? (
        <p className="mt-3 text-[#67756d]">No upcoming bookings</p>
      ) : (
        <ul className="mt-4 grid list-none gap-3 p-0">
          {shows.map((show) => {
            const showtime = nextUpcomingShowtime(show);
            const startsAt = showtime?.startsAt;
            const dateLabel = startsAt ? formatShowDateLong(startsAt) : "Date to be announced";
            const timeLabel = startsAt ? formatShowTimeRange(startsAt, showtime?.endsAt) : "Time not set";
            return (
              <li key={show.id}>
                <Link
                  className="block rounded-bobal-card border border-[#dde3e4] bg-white px-5 py-4 hover:border-bobal-teal"
                  href={`/shows/${encodeURIComponent(show.id)}`}
                >
                  <p className="m-0 font-poppins text-lg font-bold text-bobal-ink">{showTitle(show)}</p>
                  <p className="m-0 mt-1 text-sm text-[#67756d]">{showVenue(show)}</p>
                  <p className="m-0 mt-2 font-poppins text-sm font-semibold text-bobal-ink">
                    {dateLabel}
                    {timeLabel ? ` · ${timeLabel}` : ""}
                  </p>
                  <p className="m-0 mt-2 font-poppins text-sm text-bobal-orange">View event</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function AccountTickets({ city = "Bhubaneswar" }: { city?: string }) {
  const [upcoming, setUpcoming] = useState<MyTicket[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<CatalogShow[]>([]);
  const [previous, setPrevious] = useState<MyTicket[]>([]);
  const [status, setStatus] = useState<"checking" | "loading" | "ready" | "hidden" | "error">("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () => {
      const session = readSession();
      if (!session?.accessToken) {
        setUpcoming([]);
        setUpcomingEvents([]);
        setPrevious([]);
        setStatus("hidden");
        return;
      }
      const token = session.accessToken;
      setStatus("loading");
      getMyTickets(token)
        .then(async (tickets) => {
          const now = new Date();
          const uniqueEvents = collapseTicketsByEvent(tickets, now);
          const nextUpcoming = uniqueEvents.filter((ticket) => !isPreviousTicket(ticket, now));
          const nextPrevious = uniqueEvents.filter((ticket) => isPreviousTicket(ticket, now));
          setUpcoming(nextUpcoming);
          setPrevious(nextPrevious);
          if (nextUpcoming.length > 0) {
            setUpcomingEvents([]);
            setStatus("ready");
            return;
          }
          try {
            const query = new URLSearchParams({ city }).toString();
            const shows = await getCatalogShows(query);
            setUpcomingEvents(upcomingCatalogShows(shows, now));
          } catch {
            setUpcomingEvents([]);
          }
          setStatus("ready");
        })
        .catch((reason: unknown) => {
          setError(reason instanceof Error ? reason.message : "Unable to load tickets.");
          setStatus("error");
        });
    };
    load();
    window.addEventListener("storage", load);
    window.addEventListener("bobal:session", load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("bobal:session", load);
    };
  }, [city]);

  if (status === "checking" || status === "hidden") return null;

  return (
    <section id="tickets" className="mt-12" aria-labelledby="tickets-heading">
      <h2 id="tickets-heading" className="m-0 font-poppins text-[clamp(28px,3vw,36px)] font-bold text-bobal-teal">
        Tickets
      </h2>
      {status === "loading" ? <p className="mt-3 text-[#67756d]">Loading your tickets…</p> : null}
      {status === "error" ? (
        <p className="form-error mt-3" role="alert">{error}</p>
      ) : null}
      {status === "ready" ? (
        <>
          {upcoming.length > 0 ? (
            <TicketGroup title="Upcoming" tickets={upcoming} emptyLabel="No upcoming bookings" />
          ) : (
            <UpcomingCatalogGroup shows={upcomingEvents} />
          )}
          <TicketGroup title="Previous" tickets={previous} emptyLabel="No previous bookings" />
        </>
      ) : null}
    </section>
  );
}
