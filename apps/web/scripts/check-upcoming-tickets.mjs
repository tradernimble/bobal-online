/**
 * Fails if a future booking or catalog show is classified as previous.
 * Transpiles the real ticket-groups helpers, then asserts against them.
 * Run: node apps/web/scripts/check-upcoming-tickets.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const here = dirname(fileURLToPath(import.meta.url));
const libDir = join(here, "../src/lib");
const outDir = join(tmpdir(), "bobal-ticket-groups-check");
mkdirSync(outDir, { recursive: true });

function transpile(name) {
  const source = readFileSync(join(libDir, name), "utf8")
    .replaceAll('from "@/lib/api"', 'from "./api.js"')
    .replaceAll('from "@/lib/show-time"', 'from "./show-time.js"');
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    },
    fileName: name,
  });
  const outName = name.replace(/\.ts$/, ".js");
  writeFileSync(join(outDir, outName), result.outputText);
}

writeFileSync(join(outDir, "api.js"), "export {};\n");
transpile("show-time.ts");
transpile("ticket-groups.ts");

const {
  collapseTicketsByEvent,
  isPreviousTicket,
  upcomingCatalogShows,
} = await import(pathToFileURL(join(outDir, "ticket-groups.js")).href);

const now = new Date("2026-12-19T02:45:00.000Z"); // 08:15 Asia/Kolkata

const pastTicket = {
  id: "past-1",
  showtime: {
    startsAt: "2026-12-12T12:34:19.501Z",
    endsAt: "2026-12-12T14:34:19.501Z",
    show: { id: "odisha", title: "Odisha Theatre Showcase" },
  },
};

const futureTicket = {
  id: "future-1",
  showtime: {
    startsAt: "2026-12-20T17:00:00.000Z",
    endsAt: "2026-12-20T22:00:00.000Z",
    show: { id: "movie-testing", title: "movie testing" },
  },
};

const sameShowPast = {
  id: "past-same",
  showtime: {
    startsAt: "2026-12-12T12:34:19.501Z",
    endsAt: "2026-12-12T14:34:19.501Z",
    show: { id: "shared", title: "Shared Show" },
  },
};

const sameShowFuture = {
  id: "future-same",
  showtime: {
    startsAt: "2026-12-23T19:00:00.000Z",
    endsAt: "2026-12-23T22:00:00.000Z",
    show: { id: "shared", title: "Shared Show" },
  },
};

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

assert(isPreviousTicket(pastTicket, now) === true, "12 Dec Odisha booking must classify as previous");
assert(
  isPreviousTicket(futureTicket, now) === false,
  "20 Dec movie testing booking must stay upcoming, not previous",
);

const collapsed = collapseTicketsByEvent([sameShowPast, sameShowFuture], now);
assert(collapsed.length === 1, "same event must collapse to one card");
assert(collapsed[0].id === "future-same", "collapse must keep the upcoming booking when a show has both past and future");
assert(isPreviousTicket(collapsed[0], now) === false, "collapsed upcoming booking must not be classified as previous");

const catalog = [
  {
    id: "odisha",
    title: "Odisha Theatre Showcase",
    showtimes: [{ id: "s1", startsAt: "2026-12-12T12:34:19.501Z", endsAt: "2026-12-12T14:34:19.501Z" }],
  },
  {
    id: "movie-testing",
    title: "movie testing",
    showtimes: [{ id: "s2", startsAt: "2026-12-20T17:00:00.000Z", endsAt: "2026-12-20T22:00:00.000Z" }],
  },
  {
    id: "magic-show",
    title: "magic show",
    showtimes: [{ id: "s3", startsAt: "2026-12-23T19:00:00.000Z", endsAt: "2026-12-23T22:00:00.000Z" }],
  },
];

const upcoming = upcomingCatalogShows(catalog, now).map((show) => show.title);
assert(!upcoming.includes("Odisha Theatre Showcase"), "12 Dec catalog show must not appear as upcoming");
assert(upcoming.includes("movie testing"), "20 Dec movie testing must appear in upcoming catalog events");
assert(upcoming.includes("magic show"), "23 Dec magic show must appear in upcoming catalog events");

console.log("upcoming ticket classification checks passed");
