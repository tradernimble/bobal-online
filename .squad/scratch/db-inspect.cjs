const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const root = resolve(__dirname, "../..");
const requireFromApi = createRequire(resolve(root, "apps/api/package.json"));
const { config } = requireFromApi("dotenv");
const { Client } = requireFromApi("pg");
config({ path: resolve(root, ".env") });

const u = new URL(process.env.DATABASE_URL);
console.log(JSON.stringify({ host: u.hostname, port: u.port, db: u.pathname, user: u.username }));

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  await c.connect();
  const schemas = await c.query("SELECT schema_name FROM information_schema.schemata ORDER BY 1");
  console.log("schemas", schemas.rows.map((x) => x.schema_name));
  const tables = await c.query(
    "SELECT table_schema, table_name FROM information_schema.tables WHERE table_type='BASE TABLE' AND table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1,2",
  );
  console.log("tables", JSON.stringify(tables.rows));
  await c.end();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
