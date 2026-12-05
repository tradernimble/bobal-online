const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const root = resolve(__dirname, "../..");
const requireFromApi = createRequire(resolve(root, "apps/api/package.json"));
const { Client } = requireFromApi("pg");

const urls = [
  "postgresql://postgres:postgres@127.0.0.1:55433/bobal",
  "postgresql://postgres:postgres@127.0.0.1:5432/bobal",
];

(async () => {
  for (const url of urls) {
    try {
      const c = new Client({ connectionString: url, connectionTimeoutMillis: 3000 });
      await c.connect();
      const t = await c.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1",
      );
      console.log(JSON.stringify({ target: url.replace(/:[^:@]+@/, ":***@"), tables: t.rows.map((r) => r.table_name) }));
      await c.end();
    } catch (e) {
      console.log(JSON.stringify({ target: url.replace(/:[^:@]+@/, ":***@"), error: e.message }));
    }
  }
})();
