export const SUPER_ADMIN_NAV = [
  { href: "/super-admin/venues", label: "Venues" },
  { href: "/super-admin/vendors", label: "Vendors" },
] as const;

export const SUPER_ADMIN_DEFAULT_LANDING = "/super-admin/venues";

export const VENDOR_SIGNED_OUT_HEADING = "Vendors";
export const VENDOR_SIGNED_OUT_COPY =
  "Sign in with a super admin account to create vendors and share their credentials.";
export const VENDOR_FORBIDDEN_HEADING = "Super admin access required";

export type SuperAdminVendor = {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  role: "admin";
  createdAt: string;
};

export type CreateSuperAdminVendorBody = {
  name: string;
  email: string;
  mobile: string;
};

export type SuperAdminVendorCredentials = {
  email: string;
  password: string;
};

export type SuperAdminVendorCreated = SuperAdminVendor & {
  credentials: SuperAdminVendorCredentials;
};

export type SuperAdminVendorShare = {
  signInUrl: string;
  email: string;
  mobile: string;
  password: string;
};

type SessionLike = {
  accessToken?: string;
  user?: { role?: string };
} | null | undefined;

/** Create body is name, email, and mobile only. Password and role are never sent. */
export function buildCreateVendorPayload(input: {
  name?: unknown;
  email?: unknown;
  mobile?: unknown;
  password?: unknown;
  role?: unknown;
}): CreateSuperAdminVendorBody {
  return {
    name: String(input.name ?? "").trim(),
    email: String(input.email ?? "").trim(),
    mobile: String(input.mobile ?? "").trim(),
  };
}

export function vendorSignInUrl(origin: string): string {
  return `${origin.replace(/\/$/, "")}/signin`;
}

/** Exact on-screen share text from the vendor credential contract. */
export function buildVendorShareText(input: {
  origin: string;
  email: string;
  mobile: string;
  password: string;
}): string {
  return [
    "Bobal vendor sign-in",
    `URL: ${vendorSignInUrl(input.origin)}`,
    `Email: ${input.email}`,
    `Mobile: ${input.mobile}`,
    `Password: ${input.password}`,
  ].join("\n");
}

/**
 * List-row model for the vendors page.
 * Copies contract fields only, so an accidental password key is dropped.
 */
export function toVendorListRow(item: Record<string, unknown> | SuperAdminVendor): SuperAdminVendor {
  const record = item as Record<string, unknown>;
  return {
    id: String(record.id ?? ""),
    name: String(record.name ?? ""),
    email: String(record.email ?? ""),
    mobile: record.mobile == null || record.mobile === "" ? null : String(record.mobile),
    role: "admin",
    createdAt: String(record.createdAt ?? ""),
  };
}

export function shareFromCreateResponse(
  created: SuperAdminVendorCreated,
  origin: string,
): SuperAdminVendorShare {
  const email = created.credentials?.email || created.email;
  const password = created.credentials?.password ?? "";
  return {
    signInUrl: vendorSignInUrl(origin),
    email,
    mobile: created.mobile ?? "",
    password,
  };
}

export function isSuperAdminSessionLike(session: SessionLike): boolean {
  return Boolean(session?.accessToken && session.user?.role === "super_admin");
}

export type SuperAdminVendorsGate =
  | { kind: "checking"; heading: string; body: string }
  | { kind: "signed-out"; heading: string; body: string }
  | { kind: "forbidden"; heading: string; body: string; role?: string }
  | { kind: "ok" };

/** Same gate classes as venue master: checking, sign-in prompt, or super admin required. */
export function superAdminVendorsGate(
  sessionReady: boolean,
  session: SessionLike,
): SuperAdminVendorsGate {
  if (!sessionReady) {
    return { kind: "checking", heading: VENDOR_SIGNED_OUT_HEADING, body: "Checking your session…" };
  }
  if (!session?.accessToken) {
    return {
      kind: "signed-out",
      heading: VENDOR_SIGNED_OUT_HEADING,
      body: VENDOR_SIGNED_OUT_COPY,
    };
  }
  if (!isSuperAdminSessionLike(session)) {
    return {
      kind: "forbidden",
      heading: VENDOR_FORBIDDEN_HEADING,
      body: "This account is signed in but is not a super admin. Sign in with a super admin account to manage vendors.",
      role: session.user?.role,
    };
  }
  return { kind: "ok" };
}

export function accountControlDestination(role?: string | null): string | null {
  if (role === "super_admin") return SUPER_ADMIN_DEFAULT_LANDING;
  if (role === "admin") return "/admin";
  return null;
}

export function formatVendorCreatedAt(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
