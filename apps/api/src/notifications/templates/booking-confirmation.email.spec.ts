import {
  buildBookingConfirmationEmail,
  EMAIL_BRAND,
  escapeHtml,
  formatPaiseAsInr,
  formatShowDateTime,
} from "./booking-confirmation.email";

describe("booking-confirmation.email", () => {
  const sample = {
    showTitle: "Hamlet",
    venueName: "Ranga Shankara",
    startsAt: new Date("2026-12-20T14:30:00+05:30"),
    ticketReference: "BOB-ABC123",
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

  it("escapes HTML in user-provided fields", () => {
    expect(escapeHtml(`<"&'>`)).toBe("&lt;&quot;&amp;&#39;&gt;");
  });

  it("builds text + html with required booking fields and brand colors", () => {
    const email = buildBookingConfirmationEmail(sample);

    expect(email.subject).toBe("Bobal ticket confirmation — BOB-ABC123");

    expect(email.text).toContain("Show: Hamlet");
    expect(email.text).toContain("Venue: Ranga Shankara");
    expect(email.text).toContain("Ticket reference: BOB-ABC123");
    expect(email.text).toContain("Quantity: 2");
    expect(email.text).toMatch(/Amount paid:.*₹/);
    expect(email.text).not.toMatch(/paise/i);

    expect(email.html).toContain("Hamlet");
    expect(email.html).toContain("Ranga Shankara");
    expect(email.html).toContain("BOB-ABC123");
    expect(email.html).toContain("2");
    expect(email.html).toMatch(/₹/);
    expect(email.html).toContain(EMAIL_BRAND.teal);
    expect(email.html).toContain(EMAIL_BRAND.orange);
    expect(email.html).toContain(EMAIL_BRAND.cream);
    expect(email.html).toContain(EMAIL_BRAND.yellow);
    expect(email.html).toContain(EMAIL_BRAND.ink);
  });

  it("escapes show title in HTML while keeping plain text raw", () => {
    const email = buildBookingConfirmationEmail({
      ...sample,
      showTitle: `<script>alert("x")</script>`,
    });
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).not.toContain("<script>alert");
    expect(email.text).toContain(`Show: <script>alert("x")</script>`);
  });
});
