import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const here = dirname(fileURLToPath(import.meta.url));

if (process.env.BOBAL_TZ_CHECK !== "1") {
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
    env: { ...process.env, TZ: "Asia/Kolkata", BOBAL_TZ_CHECK: "1" },
    stdio: "inherit",
  });
  process.exit(child.status ?? 1);
}

const require = createRequire(import.meta.url);
const ts = require(join(here, "../node_modules/typescript"));

async function loadTs(relativePath) {
  const filename = join(here, relativePath);
  const source = readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}

const { formatShowtime, formatShowTimeRange } = await loadTs("../src/showtime.ts");
const { formatFromPrice } = await loadTs("../src/price.ts");

const probe = new Date("2026-12-15T04:30:00.000Z");
assert.notEqual(
  probe.getTimezoneOffset(),
  0,
  "check must run in a non-UTC timezone so local getters would shift the clock",
);
assert.equal(probe.getHours(), 10, "IST local clock of 04:30Z is 10:00; UTC formatting must not use it");

const formatted = formatShowtime({
  startsAt: "2026-12-15T04:30:00.000Z",
  endsAt: "2026-12-15T07:30:00.000Z",
});
assert.equal(formatted.date, "Tuesday, 15 December");
assert.equal(formatted.time, "4:30 am \u2013 7:30 am");
assert.equal(formatShowTimeRange("2026-12-15T04:30:00.000Z", null), "4:30 am");

assert.equal(formatFromPrice("15000"), "From ₹150");
assert.equal(formatFromPrice("10050"), "From ₹100.50");
assert.equal(formatFromPrice(null), null);
assert.equal(formatFromPrice(undefined), null);
assert.notEqual(formatFromPrice(null), "From ₹0");

console.log(
  JSON.stringify({
    timezoneOffsetMinutes: probe.getTimezoneOffset(),
    localHours: probe.getHours(),
    date: formatted.date,
    time: formatted.time,
    price: formatFromPrice("15000"),
    missingPrice: formatFromPrice(null),
  }),
);
