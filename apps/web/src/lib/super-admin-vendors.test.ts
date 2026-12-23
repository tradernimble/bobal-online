import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isAdminSession, isSuperAdminSession } from "./api";
import {
  SUPER_ADMIN_NAV,
  VENDOR_FORBIDDEN_HEADING,
  VENDOR_SIGNED_OUT_COPY,
  accountControlDestination,
  buildCreateVendorPayload,
  buildVendorShareText,
  superAdminVendorsGate,
  toVendorListRow,
} from "./super-admin-vendors";

const here = dirname(fileURLToPath(import.meta.url));
const webSrc = join(here, "..");

test("super-admin nav includes venues and vendors routes", () => {
  const hrefs = SUPER_ADMIN_NAV.map((item) => item.href);
  assert.deepEqual(hrefs, ["/super-admin/venues", "/super-admin/vendors"]);
  assert.deepEqual(
    SUPER_ADMIN_NAV.map((item) => item.label),
    ["Venues", "Vendors"],
  );

  const venuesSource = readFileSync(join(webSrc, "components", "super-admin-venues.tsx"), "utf8");
  const vendorsSource = readFileSync(join(webSrc, "components", "super-admin-vendors.tsx"), "utf8");
  assert.match(venuesSource, /SUPER_ADMIN_NAV/);
  assert.match(vendorsSource, /SUPER_ADMIN_NAV/);
  assert.match(venuesSource, /\/super-admin\/venues/);
  assert.match(vendorsSource, /\/super-admin\/vendors/);
});

test("create payload builder emits only name, email, and mobile", () => {
  const payload = buildCreateVendorPayload({
    name: "  Ada Vendor  ",
    email: "  ada@example.test  ",
    mobile: "  +919876543210  ",
    password: "should-not-be-sent",
    role: "admin",
  });

  assert.deepEqual(payload, {
    name: "Ada Vendor",
    email: "ada@example.test",
    mobile: "+919876543210",
  });
  assert.equal("password" in payload, false);
  assert.equal("role" in payload, false);
  assert.deepEqual(Object.keys(payload).sort(), ["email", "mobile", "name"]);

  const apiSource = readFileSync(join(here, "api.ts"), "utf8");
  assert.match(apiSource, /export async function createSuperAdminVendor/);
  assert.match(apiSource, /buildCreateVendorPayload\(body\)/);
  assert.match(apiSource, /JSON\.stringify\(payload\)/);
});

test("share-text builder matches the contract shape and includes the password once", () => {
  const password = "one-time-placeholder";
  const text = buildVendorShareText({
    origin: "https://bobal.test",
    email: "vendor@example.test",
    mobile: "+919876543210",
    password,
  });

  assert.equal(
    text,
    [
      "Bobal vendor sign-in",
      "URL: https://bobal.test/signin",
      "Email: vendor@example.test",
      "Mobile: +919876543210",
      "Password: one-time-placeholder",
    ].join("\n"),
  );
  assert.equal(text.split(password).length - 1, 1);
});

test("list-row model drops an accidental password key", () => {
  const row = toVendorListRow({
    id: "vendor-1",
    name: "Ada Vendor",
    email: "ada@example.test",
    mobile: "+919876543210",
    role: "admin",
    createdAt: "2026-12-20T00:00:00.000Z",
    password: "must-not-appear",
    credentials: { email: "ada@example.test", password: "must-not-appear" },
    passwordHash: "hash",
  });

  assert.deepEqual(row, {
    id: "vendor-1",
    name: "Ada Vendor",
    email: "ada@example.test",
    mobile: "+919876543210",
    role: "admin",
    createdAt: "2026-12-20T00:00:00.000Z",
  });
  assert.equal("password" in row, false);
  assert.equal("credentials" in row, false);
  assert.equal("passwordHash" in row, false);

  const vendorsSource = readFileSync(join(webSrc, "components", "super-admin-vendors.tsx"), "utf8");
  assert.match(vendorsSource, /toVendorListRow/);
  assert.doesNotMatch(vendorsSource, /row\.password/);
  assert.doesNotMatch(vendorsSource, /vendor\.password/);
});

test("admin and super-admin session gates and account-control destinations stay unchanged", () => {
  const admin = { accessToken: "token", user: { role: "admin" } };
  const adminFull = { accessToken: "token", user: { role: "admin", adminCapability: "full" } };
  const adminVendor = {
    accessToken: "token",
    user: { role: "admin", adminCapability: "show_create" },
  };
  const superAdmin = { accessToken: "token", user: { role: "super_admin" } };
  const customer = { accessToken: "token", user: { role: "customer" } };

  assert.equal(isAdminSession(admin), true);
  assert.equal(isAdminSession(adminFull), true);
  assert.equal(isAdminSession(adminVendor), true);
  assert.equal(isAdminSession(superAdmin), false);
  assert.equal(isAdminSession(customer), false);
  assert.equal(isAdminSession(null), false);

  assert.equal(isSuperAdminSession(superAdmin), true);
  assert.equal(isSuperAdminSession(admin), false);
  assert.equal(isSuperAdminSession(customer), false);
  assert.equal(isSuperAdminSession(null), false);

  assert.equal(accountControlDestination("super_admin"), "/super-admin/venues");
  assert.equal(accountControlDestination("admin"), "/admin");
  assert.equal(accountControlDestination("customer"), null);

  const accountSource = readFileSync(join(webSrc, "components", "account-control.tsx"), "utf8");
  assert.match(accountSource, /role === "super_admin" \? "\/super-admin\/venues"/);
  assert.match(accountSource, /role === "admin" \? "\/admin"/);
  assert.doesNotMatch(accountSource, /\/super-admin\/vendors/);
});

test("vendors page gate asks signed-out visitors to sign in and blocks other roles", () => {
  const signedOut = superAdminVendorsGate(true, null);
  assert.equal(signedOut.kind, "signed-out");
  if (signedOut.kind === "signed-out") {
    assert.match(signedOut.body, /sign in/i);
    assert.equal(signedOut.body, VENDOR_SIGNED_OUT_COPY);
  }

  const customer = superAdminVendorsGate(true, {
    accessToken: "token",
    user: { role: "customer" },
  });
  assert.equal(customer.kind, "forbidden");
  if (customer.kind === "forbidden") {
    assert.equal(customer.heading, VENDOR_FORBIDDEN_HEADING);
    assert.equal(customer.heading, "Super admin access required");
  }

  const admin = superAdminVendorsGate(true, {
    accessToken: "token",
    user: { role: "admin" },
  });
  assert.equal(admin.kind, "forbidden");

  const allowed = superAdminVendorsGate(true, {
    accessToken: "token",
    user: { role: "super_admin" },
  });
  assert.equal(allowed.kind, "ok");

  const vendorsSource = readFileSync(join(webSrc, "components", "super-admin-vendors.tsx"), "utf8");
  assert.match(vendorsSource, /superAdminVendorsGate/);
  assert.match(vendorsSource, /Sign in/);
  assert.match(vendorsSource, /Super admin access required|gate\.heading/);
});
