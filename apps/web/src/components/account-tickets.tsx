"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  formatPaise,
  getMyTickets,
  readSession,
  type MyTicket,
} from "@/lib/api";
import { formatShowDateLong, formatShowTimeRange, isoToWallClockInput } from "@/lib/show-time";

const KOLKATA = "Asia/Kolkata";

/** Current Asia/Kolkata clock truncated to `YYYY-MM-DDTHH:mm`. */
export function kolkataMinuteKey(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: KOLKATA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  let hour = pick("hour");
  if (hour === "24") hour = "00";
  return `${pick("year")}-${pick("month")}-${pick("day")}T${hour}:${pick("minute")}`;
}

/**
 * Previous when the UTC wall-clock end (or start, if there is no end),
 * truncated to `YYYY-MM-DDTHH:mm`, is strictly before the current Asia/Kolkata
 * minute. A missing start stays upcoming. A show still in progress stays upcoming.
 */
export function isPreviousTicket(ticket: MyTicket, now = new Date()) {
  const startsAt = ticket.showtime?.startsAt;
  if (!startsAt) return false;
  const boundary = ticket.showtime?.endsAt || startsAt;
  const boundaryKey = isoToWallClockInput(boundary);
  if (!boundaryKey) return false;
  return boundaryKey < kolkataMinuteKey(now);
}

function ticketTitle(ticket: MyTicket) {
  return ticket.showtime?.show?.title ?? ticket.showtime?.show?.name ?? "Experience";
}

function eventKey(ticket: MyTicket) {
  return ticket.showtime?.show?.id || ticketTitle(ticket);
}

/**
 * One card per event/show. Live admin data returns several distinct bookings
 * for Odisha Theatre Showcase; the product request is that the same event
 * must not render as repeated cards. Prefer an upcoming booking when the
 * same show also has a past one, then keep API order (newest first).
 */
export function collapseTicketsByEvent(tickets: MyTicket[], now = new Date()) {
  const chosen = new Map<string, MyTicket>();
  for (const ticket of tickets) {
    const key = eventKey(ticket);
    const existing = chosen.get(key);
    if (!existing) {
      chosen.set(key, ticket);
      continue;
    }
    if (isPreviousTicket(existing, now) && !isPreviousTicket(ticket, now)) {
      chosen.set(key, ticket);
    }
  }
  return [...chosen.values()];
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

export function AccountTickets() {
  const [upcoming, setUpcoming] = useState<MyTicket[]>([]);
  const [previous, setPrevious] = useState<MyTicket[]>([]);
  const [status, setStatus] = useState<"checking" | "loading" | "ready" | "hidden" | "error">("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () => {
      const session = readSession();
      if (!session?.accessToken) {
        setUpcoming([]);
        setPrevious([]);
        setStatus("hidden");
        return;
      }
      const token = session.accessToken;
      setStatus("loading");
      getMyTickets(token)
        .then((tickets) => {
          const now = new Date();
          const uniqueEvents = collapseTicketsByEvent(tickets, now);
          setUpcoming(uniqueEvents.filter((ticket) => !isPreviousTicket(ticket, now)));
          setPrevious(uniqueEvents.filter((ticket) => isPreviousTicket(ticket, now)));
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
  }, []);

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
          <TicketGroup title="Upcoming" tickets={upcoming} emptyLabel="No upcoming bookings" />
          <TicketGroup title="Previous" tickets={previous} emptyLabel="No previous bookings" />
        </>
      ) : null}
    </section>
  );
}
