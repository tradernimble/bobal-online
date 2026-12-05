/** Brand hex hardcoded for email clients (do not rely on CSS packages). */
export const EMAIL_BRAND = {
  teal: "#014142",
  orange: "#fb620f",
  yellow: "#f4ce52",
  cream: "#fbf7ef",
  ink: "#172625",
  white: "#ffffff",
} as const;

export type BookingConfirmationContent = {
  showTitle: string;
  venueName: string;
  startsAt: Date | string;
  ticketReference: string;
  quantity: number;
  totalPaise: number | string;
  attendeeName?: string | null;
};

export type BookingConfirmationEmail = {
  subject: string;
  text: string;
  html: string;
};

export function formatPaiseAsInr(paise: number | string): string {
  const n = Number(paise);
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n / 100);
}

export function formatShowDateTime(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
    timeZoneName: "short",
  }).format(date);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function detailRow(label: string, valueHtml: string): string {
  return `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #e8e2d6;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#5a6b6a;width:38%;vertical-align:top;">
        ${escapeHtml(label)}
      </td>
      <td style="padding:10px 0;border-bottom:1px solid #e8e2d6;font-family:Arial,Helvetica,sans-serif;font-size:15px;color:${EMAIL_BRAND.ink};font-weight:600;vertical-align:top;">
        ${valueHtml}
      </td>
    </tr>`;
}

/**
 * Builds subject + multipart bodies for a confirmed booking email.
 */
export function buildBookingConfirmationEmail(content: BookingConfirmationContent): BookingConfirmationEmail {
  const showTitle = content.showTitle?.trim() || "Your show";
  const venueName = content.venueName?.trim() || "Venue TBA";
  const ticketReference = content.ticketReference?.trim() || "—";
  const when = formatShowDateTime(content.startsAt);
  const amountInr = formatPaiseAsInr(content.totalPaise);
  const quantity = Number.isFinite(content.quantity) ? content.quantity : 0;
  const greeting = content.attendeeName?.trim()
    ? `Hi ${content.attendeeName.trim()},`
    : "Hi,";

  const subject = `Bobal ticket confirmation — ${ticketReference}`;

  const text = [
    greeting,
    "",
    "Your booking is confirmed. Here are your ticket details:",
    "",
    `Show: ${showTitle}`,
    `Venue: ${venueName}`,
    `Date/time: ${when}`,
    `Ticket reference: ${ticketReference}`,
    `Quantity: ${quantity}`,
    `Amount paid: ${amountInr}`,
    "",
    "Please keep this email for entry. See you at the show!",
    "",
    "— Bobal",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${EMAIL_BRAND.cream};">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:${EMAIL_BRAND.cream};">
    <tr>
      <td align="center" style="padding:28px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:${EMAIL_BRAND.white};border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:${EMAIL_BRAND.teal};padding:22px 28px;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:700;letter-spacing:0.04em;color:${EMAIL_BRAND.white};">
                BOBAL
              </p>
              <p style="margin:8px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${EMAIL_BRAND.yellow};">
                Ticket confirmation
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 8px;font-family:Arial,Helvetica,sans-serif;color:${EMAIL_BRAND.ink};">
              <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">
                ${escapeHtml(greeting)}
              </p>
              <p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#3d4a49;">
                Your booking is confirmed. Keep this email handy for entry.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px 8px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:${EMAIL_BRAND.cream};border-radius:8px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#5a6b6a;">
                      Show
                    </p>
                    <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:700;color:${EMAIL_BRAND.teal};line-height:1.3;">
                      ${escapeHtml(showTitle)}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 20px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                ${detailRow("Venue", escapeHtml(venueName))}
                ${detailRow("Date / time", escapeHtml(when))}
                ${detailRow("Ticket reference", `<span style="font-family:Consolas,'Courier New',monospace;color:${EMAIL_BRAND.orange};">${escapeHtml(ticketReference)}</span>`)}
                ${detailRow("Quantity", escapeHtml(String(quantity)))}
                ${detailRow("Amount paid", escapeHtml(amountInr))}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px 28px;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0;font-size:13px;line-height:1.5;color:#5a6b6a;">
                See you at the show!
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:${EMAIL_BRAND.teal};padding:16px 28px;text-align:center;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:${EMAIL_BRAND.cream};">
                Bobal · live theatre tickets
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}
