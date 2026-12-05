/**
 * SMTP smoke: mirrors NotificationsService.sendEmail env wiring + NotificationLog update.
 * Does not print secrets. Run from repo root or apps/api.
 */
import { config } from "dotenv";
import { createTransport } from "nodemailer";
import pg from "pg";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
config({ path: resolve(root, ".env") });

const bookingIdArg = process.argv[2] || null;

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
    }),
  );

  const client = new pg.Client({
    connectionString: requireEnv("DATABASE_URL"),
    connectionTimeoutMillis: 15000,
  });
  await client.connect();

  let booking;
  if (bookingIdArg) {
    const r = await client.query(
      `SELECT id, status, attendee_email AS "attendeeEmail", ticket_reference AS "ticketReference",
              quantity, total_paise AS "totalPaise"
       FROM bookings WHERE id = $1`,
      [bookingIdArg],
    );
    booking = r.rows[0];
  } else {
    const r = await client.query(
      `SELECT id, status, attendee_email AS "attendeeEmail", ticket_reference AS "ticketReference",
              quantity, total_paise AS "totalPaise"
       FROM bookings
       WHERE status = 'confirmed' AND attendee_email IS NOT NULL AND attendee_email <> ''
       ORDER BY created_at DESC LIMIT 1`,
    );
    booking = r.rows[0];
  }

  if (!booking) {
    console.log(JSON.stringify({ result: "no_confirmed_booking" }));
    await client.end();
    process.exit(2);
  }
  if (booking.status !== "confirmed") {
    console.log(JSON.stringify({ result: "booking_not_confirmed", bookingId: booking.id, status: booking.status }));
    await client.end();
    process.exit(2);
  }

  // Reset email log so send path is exercised (service skips if already sent).
  await client.query(
    `INSERT INTO notification_logs (id, booking_id, channel, status, created_at, updated_at)
     VALUES (gen_random_uuid(), $1, 'email', 'pending', NOW(), NOW())
     ON CONFLICT DO NOTHING`,
  ).catch(() => {});

  // Ensure a row exists (unique on booking_id+channel may not exist — upsert manually).
  const existing = await client.query(
    `SELECT id, status FROM notification_logs WHERE booking_id = $1 AND channel = 'email' LIMIT 1`,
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

  let status = "failed";
  let error = null;
  let providerMessageId = null;

  try {
    if (!host) throw new Error("SMTP is not configured");
    const transporter = createTransport({
      host,
      port,
      secure,
      auth: user ? { user, pass } : undefined,
    });
    const info = await transporter.sendMail({
      from,
      to: booking.attendeeEmail,
      subject: `Bobal ticket confirmation — ${booking.ticketReference}`,
      text: `Show: ${meta.title}\nVenue: ${meta.venue}\nDate/time: ${meta.startsAt}\nTicket: ${booking.ticketReference}\nQuantity: ${booking.quantity}\nAmount paid: ${booking.totalPaise} paise`,
    });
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
      bookingId: booking.id,
      ticketReference: booking.ticketReference,
      toDomain: String(booking.attendeeEmail).split("@")[1] || null,
      notificationLog: verified.rows[0],
    }),
  );

  await client.end();
  process.exit(status === "sent" ? 0 : 1);
}

main().catch((e) => {
  console.error(JSON.stringify({ fatal: e instanceof Error ? e.message : String(e) }));
  process.exit(1);
});
