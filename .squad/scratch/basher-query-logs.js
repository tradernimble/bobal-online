const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("D:/Projects/Nimble Tech/bobal/apps/api/package.json"));
req("dotenv").config({ path: resolve("D:/Projects/Nimble Tech/bobal/.env") });
const { Client } = req("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  await c.connect();
  const n = await c.query(
    "SELECT channel, status, from_address, error, LEFT(COALESCE(provider_message_id,''), 80) AS provider_message_id, updated_at FROM notification_logs WHERE booking_id = $1 ORDER BY channel",
    ["98194de8-9b94-42ea-920e-5b1cf774dacc"]
  );
  console.log(JSON.stringify(n.rows, null, 2));
  await c.end();
})().catch((e) => {
  console.error("DB_ERR", e.message);
  process.exit(1);
});
