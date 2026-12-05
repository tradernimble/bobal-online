const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve(__dirname, "../../apps/api/package.json"));
const { Client } = req("pg");

(async () => {
  const c = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000,
  });
  await c.connect();
  const b = await c.query(
    "SELECT id, status, attendee_email, ticket_reference FROM bookings WHERE id = $1 OR ticket_reference = $2",
    ["3fb489c0-b6b3-45e8-a01c-3353c851e1b8", "BOBAL-3FB489C0"],
  );
  console.log(JSON.stringify({ booking: b.rows }, null, 2));
  const n = await c.query(
    "SELECT channel, status, from_address, error, LEFT(COALESCE(provider_message_id, ''), 80) AS provider_message_id FROM notification_logs WHERE booking_id = $1",
    ["3fb489c0-b6b3-45e8-a01c-3353c851e1b8"],
  );
  console.log(JSON.stringify({ logs: n.rows }, null, 2));
  await c.end();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
