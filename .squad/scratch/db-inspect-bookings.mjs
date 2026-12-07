import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(resolve(root, "apps/api/package.json"));
const { config } = require("dotenv");
const pg = require("pg");
config({ path: resolve(root, ".env") });

const c = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 15000,
});
await c.connect();
const counts = await c.query(
  "SELECT status, count(*)::int AS n FROM bookings GROUP BY status ORDER BY n DESC",
);
const any = await c.query(
  "SELECT id, status, ticket_reference, attendee_email FROM bookings ORDER BY created_at DESC LIMIT 5",
);
const ttCols = await c.query(
  `SELECT column_name FROM information_schema.columns WHERE table_name = 'ticket_types' ORDER BY ordinal_position`,
);
const st = await c.query(`SELECT id, show_id FROM showtimes ORDER BY starts_at DESC LIMIT 3`);
const tt = await c.query(`SELECT id FROM ticket_types LIMIT 3`);
console.log(
  JSON.stringify({
    bookingsByStatus: counts.rows,
    recent: any.rows,
    ticketTypeCols: ttCols.rows.map((r) => r.column_name),
    showtimes: st.rows,
    ticketTypes: tt.rows,
  }),
);
await c.end();
