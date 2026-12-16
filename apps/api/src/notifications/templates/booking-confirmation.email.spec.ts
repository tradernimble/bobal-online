import { formatShowtime, ticketQrText } from "@bobal/shared/ticket-qr";
import { toBuffer } from "qrcode";
import {
  bookingConfirmationQrText,
  buildBookingConfirmationEmail,
  EMAIL_BRAND,
  escapeHtml,
  formatPaiseAsInr,
  formatShowDateTime,
  TICKET_QR_CID,
  TICKET_QR_FILENAME,
  TICKET_QR_PNG_OPTIONS,
  type BookingConfirmationContent,
  type BookingConfirmationEmail,
} from "./booking-confirmation.email";

/** Customer ticket text: the same lines ticketQrText puts on the web ticket QR. */
function customerTicketQrText(content: BookingConfirmationContent) {
  const showtime = content.startsAt instanceof Date ? content.startsAt.toISOString() : content.startsAt.trim();
  return ticketQrText({
    ticketReference: content.ticketReference.trim(),
    show: content.showTitle.trim(),
    ticket: content.ticketTypeName?.trim(),
    quantity: String(content.quantity),
    venue: content.venueName.trim(),
    showtime,
  });
}

async function expectTicketQr(email: BookingConfirmationEmail, content: BookingConfirmationContent) {
  expect(email.html).toContain(`src="cid:${TICKET_QR_CID}"`);
  expect(email.html).not.toContain("data:image");
  expect(email.attachments).toHaveLength(1);
  const qr = email.attachments[0];
  expect(qr?.filename).toBe(TICKET_QR_FILENAME);
  expect(qr?.cid).toBe(TICKET_QR_CID);
  expect(qr?.contentType).toBe("image/png");
  expect(qr?.contentDisposition).toBe("inline");

  const payload = customerTicketQrText(content);
  const showtime = content.startsAt instanceof Date ? content.startsAt.toISOString() : content.startsAt.trim();
  expect(payload).toBe([
    "Bobal ticket",
    content.ticketReference.trim(),
    content.showTitle.trim(),
    `${content.ticketTypeName?.trim()} x ${content.quantity}`,
    content.venueName.trim(),
    formatShowtime(showtime),
  ].join("\n"));
  expect(bookingConfirmationQrText(content)).toBe(payload);
  expect(payload).not.toBe(content.ticketReference.trim());

  const expected = await toBuffer(payload, TICKET_QR_PNG_OPTIONS);
  const referenceOnly = await toBuffer(content.ticketReference.trim(), TICKET_QR_PNG_OPTIONS);
  expect(qr?.content.equals(expected)).toBe(true);
  expect(qr?.content.equals(referenceOnly)).toBe(false);
}

describe("booking-confirmation.email", () => {
  const sample = {
    showTitle: "Hamlet",
    venueName: "Ranga Shankara",
    startsAt: new Date("2026-12-20T14:30:00+05:30"),
    ticketReference: "BOB-ABC123",
    ticketTypeName: "Stalls",
    quantity: 2,
    totalPaise: "49900",
    attendeeName: "Sunil",
  };

  it("formats paise as INR rupees for humans", () => {
    expect(formatPaiseAsInr(49900)).toBe(
      new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(499),
    );
    expect(formatPaiseAsInr("10000")).toBe(
      new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(100),
    );
    expect(formatPaiseAsInr(49900)).not.toMatch(/paise/i);
  });

  it("formats show datetime in Asia/Kolkata", () => {
    const formatted = formatShowDateTime(sample.startsAt);
    expect(formatted).toMatch(/20/);
    expect(formatted).toMatch(/Dec/i);
    expect(formatted).toMatch(/2026/);
  });

  it("formats the customer QR showtime the same for an ISO instant and the offset string", () => {
    expect(formatShowtime(sample.startsAt.toISOString())).toBe(formatShowtime("2026-12-20T14:30:00+05:30"));
  });

  it("escapes HTML in user-provided fields", () => {
    expect(escapeHtml(`<"&'>`)).toBe("&lt;&quot;&amp;&#39;&gt;");
  });

  it("builds text + html with required booking fields, brand colors, and a ticket QR", async () => {
    const email = await buildBookingConfirmationEmail(sample);
    const when = formatShowDateTime(sample.startsAt);

    expect(email.subject).toBe("Bobal ticket confirmation — BOB-ABC123");

    expect(email.text).toContain("Show: Hamlet");
    expect(email.text).toContain("Venue: Ranga Shankara");
    expect(email.text).toContain(`Date/time: ${when}`);
    expect(email.text).toContain("Ticket reference: BOB-ABC123");
    expect(email.text).toContain("Quantity: 2");
    expect(email.text).toMatch(/Amount paid:.*₹/);
    expect(email.text).not.toMatch(/paise/i);

    expect(email.html).toContain("Hamlet");
    expect(email.html).toContain("Ranga Shankara");
    expect(email.html).toContain(when);
    expect(email.html).toContain("BOB-ABC123");
    expect(email.html).toContain("2");
    expect(email.html).toMatch(/₹/);
    expect(email.html).toContain(EMAIL_BRAND.teal);
    expect(email.html).toContain(EMAIL_BRAND.orange);
    expect(email.html).toContain(EMAIL_BRAND.cream);
    expect(email.html).toContain(EMAIL_BRAND.yellow);
    expect(email.html).toContain(EMAIL_BRAND.ink);

    await expectTicketQr(email, sample);
  });

  it("escapes show title in HTML while keeping plain text raw", async () => {
    const content = {
      ...sample,
      showTitle: `<script>alert("x")</script>`,
    };
    const email = await buildBookingConfirmationEmail(content);
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).not.toContain("<script>alert");
    expect(email.text).toContain(`Show: <script>alert("x")</script>`);
    await expectTicketQr(email, content);
  });
});
