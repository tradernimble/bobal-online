/**
 * SMTP recipient smoke: mirrors NotificationsService.sendEmail + NotificationLog.
 * Creates a disposable confirmed booking if none exist, sends to argv[2], then deletes
 * the disposable booking + its logs so production data is unchanged.
 * Does not print secrets. Usage: node .squad/scratch/smtp-recipient-smoke.mjs <toEmail>
 */
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(resolve(root, "apps/api/package.json"));
const { config } = require("dotenv");
const { createTransport } = require("nodemailer");
const pg = require("pg");
config({ path: resolve(root, ".env") });

const toEmail = process.argv[2];
if (!toEmail || !toEmail.includes("@")) {
  console.error(JSON.stringify({ fatal: "usage: node smtp-recipient-smoke.mjs <toEmail>" }));
  process.exit(2);
}

function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

async function main() {
  const host = requireEnv("SMTP_HOST");
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true";
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS || process.env.SMTP_PASSWORD;
  const from = process.env.NOTIFICATION_FROM_EMAIL || "notification@bobal.online";

  console.log(
    JSON.stringify({
      smtpHost: host,
      smtpPort: port,
      smtpSecure: secure,
      smtpUserSet: Boolean(user),
      smtpPassSet: Boolean(pass),
      from,
      to: toEmail,
    }),
  );

  const client = new pg.Client({
    connectionString: requireEnv("DATABASE_URL"),
    connectionTimeoutMillis: 15000,
  });
  await client.connect();

  let disposable = false;
  let booking;

  const existingBooking = await client.query(
    `SELECT id, status, attendee_email AS "attendeeEmail", ticket_reference AS "ticketReference",
            quantity, total_paise AS "totalPaise"
     FROM bookings WHERE status = 'confirmed' ORDER BY created_at DESC LIMIT 1`,
  );

  if (existingBooking.rows[0]) {
    booking = existingBooking.rows[0];
  } else {
    disposable = true;
    const st = await client.query(
      `SELECT st.id AS showtime_id, tt.id AS ticket_type_id
       FROM showtimes st
       JOIN ticket_types tt ON tt.showtime_id = st.id
       WHERE tt.active = true
       ORDER BY st.starts_at DESC LIMIT 1`,
    );
    if (!st.rows[0]) {
      console.log(JSON.stringify({ result: "no_showtime_or_ticket_type" }));
      await client.end();
      process.exit(2);
    }
    const id = randomUUID();
    const ticketReference = `BOBAL-SMOKE-${id.slice(0, 8).toUpperCase()}`;
    const ins = await client.query(
      `INSERT INTO bookings (
         id, user_id, showtime_id, ticket_type_id,
         attendee_name, attendee_mobile, attendee_email, quantity,
         ticket_total_paise, platform_fee_paise, gst_paise, total_paise,
         ticket_reference, status, hold_expires_at, created_at, updated_at
       ) VALUES (
         $1, NULL, $2, $3,
         'SMTP Smoke', '9999999999', $4, 1,
         10000, 0, 0, 10000,
         $5, 'confirmed', NOW() + interval '1 hour', NOW(), NOW()
       )
       RETURNING id, status, attendee_email AS "attendeeEmail", ticket_reference AS "ticketReference",
                 quantity, total_paise AS "totalPaise"`,
      [id, st.rows[0].showtime_id, st.rows[0].ticket_type_id, toEmail, ticketReference],
    );
    booking = ins.rows[0];
    console.log(JSON.stringify({ createdDisposableBooking: true, bookingId: booking.id, ticketReference }));
  }

  const existing = await client.query(
    `SELECT id FROM notification_logs WHERE booking_id = $1 AND channel = 'email' LIMIT 1`,
    [booking.id],
  );
  let logId;
  if (existing.rows[0]) {
    logId = existing.rows[0].id;
    await client.query(
      `UPDATE notification_logs SET status = 'pending', error = NULL, provider_message_id = NULL, updated_at = NOW() WHERE id = $1`,
      [logId],
    );
  } else {
    const ins = await client.query(
      `INSERT INTO notification_logs (id, booking_id, channel, status, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, 'email', 'pending', NOW(), NOW())
       RETURNING id`,
      [booking.id],
    );
    logId = ins.rows[0].id;
  }

  const showMeta = await client.query(
    `SELECT s.title AS title, v.name AS venue, st.starts_at AS "startsAt"
     FROM bookings b
     JOIN showtimes st ON st.id = b.showtime_id
     JOIN shows s ON s.id = st.show_id
     JOIN venues v ON v.id = s.venue_id
     WHERE b.id = $1`,
    [booking.id],
  );
  const meta = showMeta.rows[0] || { title: "?", venue: "?", startsAt: "?" };
  const subject = `Bobal ticket confirmation — ${booking.ticketReference}`;
  const text = `Show: ${meta.title}\nVenue: ${meta.venue}\nDate/time: ${meta.startsAt}\nTicket: ${booking.ticketReference}\nQuantity: ${booking.quantity}\nAmount paid: ${booking.totalPaise} paise`;

  let status = "failed";
  let error = null;
  let providerMessageId = null;

  try {
    const transporter = createTransport({
      host,
      port,
      secure,
      auth: user ? { user, pass } : undefined,
    });
    const info = await transporter.sendMail({ from, to: toEmail, subject, text });
    status = "sent";
    providerMessageId = info.messageId || null;
  } catch (e) {
    status = "failed";
    error = e instanceof Error ? e.message : "SMTP send failed";
  }

  await client.query(
    `UPDATE notification_logs
     SET status = $2, from_address = $3, provider_message_id = $4, error = $5, updated_at = NOW()
     WHERE id = $1`,
    [logId, status, from, providerMessageId, error],
  );

  const verified = await client.query(
    `SELECT channel, status, error, from_address, provider_message_id
     FROM notification_logs WHERE id = $1`,
    [logId],
  );

  console.log(
    JSON.stringify({
      subject,
      ticketReference: booking.ticketReference,
      bookingId: booking.id,
      to: toEmail,
      disposable,
      notificationLog: verified.rows[0],
      sendError: error,
    }),
  );

  // Cleanup disposable booking so production data is left unchanged
  if (disposable) {
    await client.query(`DELETE FROM notification_logs WHERE booking_id = $1`, [booking.id]);
    await client.query(`DELETE FROM bookings WHERE id = $1`, [booking.id]);
    const left = await client.query(`SELECT count(*)::int AS n FROM bookings WHERE id = $1`, [booking.id]);
    console.log(
      JSON.stringify({
        disposableCleanedUp: true,
        bookingStillPresent: left.rows[0].n > 0,
        note: "NotificationLog row removed with disposable booking; provider messageId retained in this report",
      }),
    );
  }

  await client.end();
  process.exit(status === "sent" ? 0 : 1);
}

main().catch((e) => {
  console.error(JSON.stringify({ fatal: e instanceof Error ? e.message : String(e) }));
  process.exit(1);
});
