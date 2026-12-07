const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("D:/Projects/Nimble Tech/bobal/apps/api/package.json"));
req("dotenv").config({ path: resolve("D:/Projects/Nimble Tech/bobal/.env") });
const { Client } = req("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  await c.connect();
  const r = await c.query(
    "SELECT id, status, attendee_mobile, attendee_email, ticket_reference FROM bookings WHERE status = $1 ORDER BY created_at DESC LIMIT 5",
    ["confirmed"]
  );
  console.log(JSON.stringify(r.rows, null, 2));
  await c.end();
})().catch((e) => {
  console.error("DB_ERR", e.message);
  process.exit(1);
});
