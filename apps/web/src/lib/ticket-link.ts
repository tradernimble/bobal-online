export interface TicketDetails {
  bookingId?: string;
  ticketReference?: string;
  show?: string;
  ticket?: string;
  quantity?: string;
  venue?: string;
  showtime?: string;
}

export function formatShowtime(showtime?: string) {
  if (!showtime) return undefined;
  const date = new Date(showtime);
  if (Number.isNaN(date.getTime())) return showtime;
  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
}

export function ticketQrText(details: TicketDetails) {
  const tickets = details.ticket
    ? `${details.ticket}${details.quantity ? ` x ${details.quantity}` : ""}`
    : undefined;
  const lines = [
    "Bobal ticket",
    details.ticketReference,
    details.show,
    tickets,
    details.venue,
    formatShowtime(details.showtime),
  ].filter((line): line is string => Boolean(line));
  return lines.join("\n");
}
