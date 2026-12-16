/**
 * Customer ticket QR text. The web ticket and the confirmation email both use this.
 * CommonJS so the API (compiled to require) can load it without a TypeScript entry.
 */

function formatShowtime(showtime) {
  if (!showtime) return undefined;
  const date = new Date(showtime);
  if (Number.isNaN(date.getTime())) return showtime;
  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
}

function ticketQrText(details) {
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
  ].filter((line) => Boolean(line));
  return lines.join("\n");
}

module.exports = { formatShowtime, ticketQrText };
