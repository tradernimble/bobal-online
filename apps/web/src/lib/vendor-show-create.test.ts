import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  isAdminSession,
  isFullAdminSession,
  isShowCreateOnlyAdmin,
} from "./api";
import { accountControlDestination } from "./super-admin-vendors";
import {
  adminConsoleSurface,
  buildVendorPublishBody,
  buildVendorShowCreatePayload,
  buildVendorShowtimePayload,
  buildVendorTicketTypePayload,
  venuePickerOptions,
} from "./vendor-show-create";

const here = dirname(fileURLToPath(import.meta.url));
const webSrc = join(here, "..");

test("admin session helpers fail closed on missing capability and keep role === admin", () => {
  const adminNoCapability = { accessToken: "token", user: { role: "admin" } };
  const fullAdmin = {
    accessToken: "token",
    user: { role: "admin", adminCapability: "full" },
  };
  const vendor = {
    accessToken: "token",
    user: { role: "admin", adminCapability: "show_create" },
  };
  const superAdmin = {
    accessToken: "token",
    user: { role: "super_admin", adminCapability: "full" },
  };
  const customer = {
    accessToken: "token",
    user: { role: "customer", adminCapability: "full" },
  };

  assert.equal(isAdminSession(adminNoCapability), true);
  assert.equal(isAdminSession(fullAdmin), true);
  assert.equal(isAdminSession(vendor), true);
  assert.equal(isAdminSession(superAdmin), false);
  assert.equal(isAdminSession(customer), false);
  assert.equal(isAdminSession(null), false);

  assert.equal(isFullAdminSession(fullAdmin), true);
  assert.equal(isFullAdminSession(adminNoCapability), false);
  assert.equal(isFullAdminSession(vendor), false);
  assert.equal(isFullAdminSession(superAdmin), false);
  assert.equal(isFullAdminSession(customer), false);

  assert.equal(isShowCreateOnlyAdmin(vendor), true);
  assert.equal(isShowCreateOnlyAdmin(adminNoCapability), true);
  assert.equal(isShowCreateOnlyAdmin(fullAdmin), false);
  assert.equal(isShowCreateOnlyAdmin(superAdmin), false);
  assert.equal(isShowCreateOnlyAdmin(customer), false);
});

test("account-control destination for admin remains /admin", () => {
  assert.equal(accountControlDestination("admin"), "/admin");
  assert.equal(accountControlDestination("super_admin"), "/super-admin/venues");
  assert.equal(accountControlDestination("customer"), null);

  const accountSource = readFileSync(join(webSrc, "components", "account-control.tsx"), "utf8");
  assert.match(accountSource, /role === "admin" \? "\/admin"/);
  assert.doesNotMatch(accountSource, /adminCapability/);
});

test("vendor create payload emits title, category, venueId, and optional description only", () => {
  const payload = buildVendorShowCreatePayload({
    title: "  Evening Play  ",
    category: "theatres",
    venueId: "  venue-1  ",
    description: "  A short run.  ",
    venueName: "Should not be sent",
    cityId: "city-1",
    password: "must-not-appear",
    published: true,
  });

  assert.deepEqual(payload, {
    title: "Evening Play",
    category: "theatres",
    venueId: "venue-1",
    description: "A short run.",
  });
  assert.equal("venueName" in payload, false);
  assert.equal("cityId" in payload, false);
  assert.equal("password" in payload, false);
  assert.equal("published" in payload, false);
  assert.deepEqual(Object.keys(payload).sort(), ["category", "description", "title", "venueId"]);

  const withoutDescription = buildVendorShowCreatePayload({
    title: "Matinee",
    category: "movies",
    venueId: "venue-2",
    description: "   ",
    published: true,
  });
  assert.deepEqual(withoutDescription, {
    title: "Matinee",
    category: "movies",
    venueId: "venue-2",
  });
  assert.equal("published" in withoutDescription, false);
});

test("vendor publish body is exactly { published: true }", () => {
  const body = buildVendorPublishBody();
  assert.deepEqual(body, { published: true });
  assert.deepEqual(Object.keys(body), ["published"]);
  assert.equal(body.published, true);
});

test("showtime payload uses showId and ISO startsAt; ticket payload omits remaining", () => {
  const showtime = buildVendorShowtimePayload({
    showId: "show-1",
    startsAt: "2026-12-21T19:30",
    endsAt: "2026-12-21T21:00",
  });
  assert.equal(showtime.showId, "show-1");
  assert.equal(showtime.startsAt, "2026-12-21T19:30:00.000Z");
  assert.equal(showtime.endsAt, "2026-12-21T21:00:00.000Z");
  assert.match(showtime.startsAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

  const startOnly = buildVendorShowtimePayload({
    showId: "show-1",
    startsAt: "2026-12-21T19:30",
  });
  assert.equal("endsAt" in startOnly, false);

  const ticket = buildVendorTicketTypePayload({
    showtimeId: "slot-1",
    name: "  Gold  ",
    priceRupees: "150",
    inventory: "40",
    remaining: 40,
  });
  assert.deepEqual(ticket, {
    showtimeId: "slot-1",
    name: "Gold",
    pricePaise: 15000,
    inventory: 40,
  });
  assert.equal(Number.isInteger(ticket.pricePaise), true);
  assert.equal(Number.isInteger(ticket.inventory), true);
  assert.equal("remaining" in ticket, false);
});

test("venue picker maps GET /admin/venues fixtures and drops inactive venues", () => {
  const options = venuePickerOptions([
    {
      id: "venue-active",
      name: "Rabindra Mandap",
      address: "Unit-1, Bhubaneswar",
      cityId: "city-1",
      active: true,
      city: { id: "city-1", name: "Bhubaneswar", slug: "bhubaneswar", active: true },
    },
    {
      id: "venue-inactive",
      name: "Closed Hall",
      cityId: "city-1",
      active: false,
      city: { id: "city-1", name: "Bhubaneswar", slug: "bhubaneswar", active: true },
    },
  ]);

  assert.deepEqual(options, [
    { value: "venue-active", label: "Rabindra Mandap — Bhubaneswar" },
  ]);
  assert.equal(options[0]?.value, "venue-active");
  assert.match(options[0]?.label ?? "", /Rabindra Mandap/);
  assert.match(options[0]?.label ?? "", /Bhubaneswar/);
  assert.equal(
    options.some((option) => option.value === "venue-inactive"),
    false,
  );
});

test("vendor surface source hides catalog tabs and forbidden admin writes", () => {
  const vendorSource = readFileSync(join(webSrc, "components", "vendor-show-create.tsx"), "utf8");
  const catalogSource = readFileSync(join(webSrc, "components", "admin-catalog.tsx"), "utf8");
  const helperSource = readFileSync(join(here, "vendor-show-create.ts"), "utf8");
  const apiSource = readFileSync(join(here, "api.ts"), "utf8");

  assert.doesNotMatch(vendorSource, />\s*Cities\s*</);
  assert.doesNotMatch(vendorSource, />\s*Bookings\s*</);
  assert.doesNotMatch(vendorSource, /["']Cities["']/);
  assert.doesNotMatch(vendorSource, /["']Bookings["']/);
  assert.doesNotMatch(vendorSource, /admin-tabs/);
  assert.doesNotMatch(vendorSource, />\s*Edit\s*</);
  assert.doesNotMatch(vendorSource, /Unpublish/);
  assert.doesNotMatch(vendorSource, /method:\s*"POST"[\s\S]{0,80}admin\/venues/);
  assert.doesNotMatch(vendorSource, /method:\s*"PATCH"[\s\S]{0,80}admin\/venues/);
  assert.doesNotMatch(vendorSource, /["'`]admin\/venues["'`]/);
  assert.doesNotMatch(vendorSource, /apiRequest(?:<[^>]*>)?\(\s*["'`]admin\/shows["'`]\s*,\s*\{\s*headers:/);
  assert.match(vendorSource, /getAdminVenues/);
  assert.match(vendorSource, /method:\s*"POST"/);
  assert.match(vendorSource, /["'`]admin\/shows["'`]/);
  assert.match(vendorSource, /buildVendorPublishBody/);
  assert.match(helperSource, /published:\s*true/);
  assert.match(apiSource, /export async function getAdminVenues/);
  assert.match(apiSource, /["'`]admin\/venues["'`]/);

  assert.match(catalogSource, /\[\s*"shows",\s*"Shows"\s*\]/);
  assert.match(catalogSource, /\[\s*"cities",\s*"Cities"\s*\]/);
  assert.match(catalogSource, /\[\s*"bookings",\s*"Bookings"\s*\]/);
  assert.match(catalogSource, /Shows/);
  assert.match(catalogSource, /Cities/);
  assert.match(catalogSource, /Bookings/);
});

test("/admin branches full admin to the catalog and vendor to create-only", () => {
  const fullAdmin = {
    accessToken: "token",
    user: { role: "admin", adminCapability: "full" },
  };
  const vendor = {
    accessToken: "token",
    user: { role: "admin", adminCapability: "show_create" },
  };
  const staleAdmin = { accessToken: "token", user: { role: "admin" } };

  assert.equal(adminConsoleSurface(fullAdmin), "catalog");
  assert.equal(adminConsoleSurface(vendor), "vendor-create");
  assert.equal(adminConsoleSurface(staleAdmin), "vendor-create");
  assert.equal(adminConsoleSurface(null), "gate");
  assert.equal(
    adminConsoleSurface({ accessToken: "token", user: { role: "customer" } }),
    "gate",
  );

  const pageSource = readFileSync(join(webSrc, "app", "admin", "page.tsx"), "utf8");
  const catalogSource = readFileSync(join(webSrc, "components", "admin-catalog.tsx"), "utf8");
  assert.match(pageSource, /adminConsoleSurface/);
  assert.match(pageSource, /VendorShowCreate/);
  assert.match(pageSource, /AdminCatalog/);
  assert.match(pageSource, /vendor-create/);
  assert.match(catalogSource, /isShowCreateOnlyAdmin/);
  assert.match(catalogSource, /VendorShowCreate/);
  assert.match(catalogSource, /isFullAdminSession/);
});
