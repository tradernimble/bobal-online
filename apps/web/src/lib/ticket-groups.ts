import type { CatalogShow, MyTicket } from "@/lib/api";
import { isoToWallClockInput } from "@/lib/show-time";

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
export function isPreviousShowtime(
  startsAt?: string | null,
  endsAt?: string | null,
  now = new Date(),
) {
  if (!startsAt) return false;
  const boundary = endsAt || startsAt;
  const boundaryKey = isoToWallClockInput(boundary);
  if (!boundaryKey) return false;
  return boundaryKey < kolkataMinuteKey(now);
}

export function isPreviousTicket(ticket: MyTicket, now = new Date()) {
  return isPreviousShowtime(ticket.showtime?.startsAt, ticket.showtime?.endsAt, now);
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

export function nextUpcomingShowtime(show: CatalogShow, now = new Date()) {
  const showtimes = [...(show.showtimes ?? [])].sort((a, b) =>
    String(a.startsAt ?? "").localeCompare(String(b.startsAt ?? "")),
  );
  return showtimes.find((showtime) => !isPreviousShowtime(showtime.startsAt, showtime.endsAt, now));
}

/** Published catalog shows that still have a future or in-progress showtime. */
export function upcomingCatalogShows(shows: CatalogShow[], now = new Date()) {
  return shows.filter((show) => Boolean(nextUpcomingShowtime(show, now)));
}
