import {
  buildCreateVendorPayload,
  toVendorListRow,
  type CreateSuperAdminVendorBody,
  type SuperAdminVendor,
  type SuperAdminVendorCreated,
} from "./super-admin-vendors";

export type ApiError = Error & { status?: number };

export type {
  CreateSuperAdminVendorBody,
  SuperAdminVendor,
  SuperAdminVendorCreated,
  SuperAdminVendorCredentials,
} from "./super-admin-vendors";

export interface AuthSession {
  accessToken: string;
  refreshToken?: string;
  user?: {
    id?: string;
    name?: string;
    email?: string;
    mobile?: string | null;
    role?: string;
    /** `full` for the seeded admin; `show_create` for vendors. Missing fails closed to show-create. */
    adminCapability?: string;
  };
}

export interface ProfileUser {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  role?: string;
}

export interface MyTicket {
  id: string;
  quantity?: number;
  ticketTotalPaise?: string | number;
  totalPaise?: string | number;
  ticketReference?: string | null;
  status?: string;
  createdAt?: string;
  showtime?: {
    id?: string;
    startsAt?: string | null;
    endsAt?: string | null;
    show?: {
      id?: string;
      title?: string;
      name?: string;
      venue?: { id?: string; name?: string; address?: string | null };
    };
  };
  ticketType?: { id?: string; name?: string; pricePaise?: string | number };
}

export interface CatalogShow {
  id: string;
  title?: string;
  name?: string;
  category?: string;
  city?: string;
  description?: string;
  venue?: {
    id?: string;
    name?: string;
    address?: string;
    active?: boolean;
    city?: string | { id?: string; name?: string; slug?: string };
  };
  venueName?: string;
  venueId?: string;
  location?: string;
  published?: boolean;
  isPublished?: boolean;
  imageUrl?: string;
  coverImageUrl?: string;
  mediaUrl?: string;
  /** Uploaded image paths. The first entry is the card image (`mediaUrl`). */
  mediaUrls?: string[];
  startingPrice?: number;
  /** Min active ticket price across active showtimes (bigint string); null when none. */
  startingPricePaise?: number | string | null;
  price?: number;
  pricePaise?: number | string;
  platformFeePaise?: number | string;
  gstPaise?: number | string;
  totalPaise?: number | string;
  ticketTotalPaise?: number | string;
  ticketReference?: string;
  showtimes?: Array<{
    id: string;
    startsAt?: string;
    endsAt?: string | null;
    dateTime?: string;
    active?: boolean;
    ticketTypes?: Array<{
      id: string;
      name: string;
      price?: number;
      priceInPaise?: number | string;
      pricePaise?: number | string;
      remaining?: number;
      inventory?: number;
      active?: boolean;
    }>;
    tickets?: Array<{
      id: string;
      name: string;
      pricePaise?: number | string;
      inventory?: number;
      remaining?: number;
      active?: boolean;
    }>;
  }>;
}

/** Client-side admin gate: JWT/session user.role must be `admin`. */
export function isAdminSession(session: AuthSession | null | undefined): boolean {
  return Boolean(session?.accessToken && session.user?.role === "admin");
}

/** Seeded catalog operator. Missing or non-`full` capability is not a full admin. */
export function isFullAdminSession(session: AuthSession | null | undefined): boolean {
  return isAdminSession(session) && session?.user?.adminCapability === "full";
}

/**
 * Vendor / fail-closed admin: signed-in `admin` whose capability is not exactly `full`.
 * Missing `adminCapability` counts as show-create.
 */
export function isShowCreateOnlyAdmin(session: AuthSession | null | undefined): boolean {
  return isAdminSession(session) && session?.user?.adminCapability !== "full";
}

/** Client-side super admin gate: JWT/session user.role must be `super_admin`. */
export function isSuperAdminSession(session: AuthSession | null | undefined): boolean {
  return Boolean(session?.accessToken && session.user?.role === "super_admin");
}

const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

export function getApiUrl(path: string) {
  return `${apiBaseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

/** Uploaded show images are files on the API host (`/uploads/...`). */
export function mediaSrc(url?: string | null, fallback = "") {
  if (!url) return fallback;
  if (/^(https?:|blob:|data:)/.test(url)) return url;
  const origin = apiBaseUrl.replace(/\/api\/v1\/?$/, "");
  return `${origin}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const savedSession = readSession();
  if (savedSession?.accessToken && headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${savedSession.accessToken}`);
  }
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const request = {
    ...options,
    headers,
    cache: "no-store",
  } satisfies RequestInit;
  let response = await fetch(getApiUrl(path), request);

  if (
    response.status === 401 &&
    typeof window !== "undefined" &&
    !path.startsWith("auth/") &&
    !path.startsWith("/auth/")
  ) {
    const current = readSession();
    if (current?.refreshToken) {
      try {
        const refreshed = await fetch(getApiUrl("auth/refresh"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
          cache: "no-store",
        });
        if (refreshed.ok) {
          const nextSession = (await refreshed.json()) as AuthSession;
          persistSession({ ...nextSession, user: nextSession.user ?? current.user });
          headers.set("Authorization", `Bearer ${nextSession.accessToken}`);
          response = await fetch(getApiUrl(path), { ...request, headers });
        } else {
          clearSession();
        }
      } catch {
        clearSession();
      }
    }
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as {
        message?: string | string[];
        error?: string;
      };
      message = Array.isArray(payload.message)
        ? payload.message.join(", ")
        : payload.message ?? payload.error ?? message;
    } catch {
      // Keep the useful HTTP status when an API error has no JSON body.
    }
    const error = new Error(message) as ApiError;
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function getCatalogShows(query = ""): Promise<CatalogShow[]> {
  const result = await apiRequest<
    CatalogShow[] | { shows?: CatalogShow[]; items?: CatalogShow[]; data?: CatalogShow[] }
  >(`catalog/shows${query ? `?${query}` : ""}`);
  if (Array.isArray(result)) return result;
  return result.shows ?? result.items ?? result.data ?? [];
}

export async function getCatalogCities(): Promise<Array<{ id?: string; name: string; slug: string }>> {
  const result = await apiRequest<
    | Array<{ id?: string; name: string; slug: string }>
    | { cities?: Array<{ id?: string; name: string; slug: string }>; data?: Array<{ id?: string; name: string; slug: string }> }
  >("catalog/cities");
  if (Array.isArray(result)) return result;
  return result.cities ?? result.data ?? [];
}

/**
 * Returns null for published-not-found (404).
 * Network / non-404 API failures propagate so callers can distinguish error vs missing.
 */
export async function getCatalogShow(id: string): Promise<CatalogShow | null> {
  try {
    const result = await apiRequest<CatalogShow | { show?: CatalogShow }>(
      `catalog/shows/${encodeURIComponent(id)}`,
    );
    const wrapped = result as { show?: CatalogShow };
    return wrapped.show ?? (result as CatalogShow);
  } catch (error) {
    if ((error as ApiError).status === 404) return null;
    throw error;
  }
}

export function catalogLoadErrorMessage(error: unknown, fallback = "Unable to load catalog.") {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export const SESSION_STORAGE_KEY = "bobal.auth.session";

export function readSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!value) return null;
    const session = JSON.parse(value) as AuthSession;
    return typeof session.accessToken === "string" ? session : null;
  } catch {
    return null;
  }
}

export function persistSession(session: AuthSession) {
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  window.dispatchEvent(new Event("bobal:session"));
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  window.dispatchEvent(new Event("bobal:session"));
}

/**
 * Writes the profile user onto the stored session.
 * Replaces the access token only when the profile response includes one (email changed).
 * Never replaces the refresh token — these routes do not return one.
 */
export function persistProfileUpdate(user: ProfileUser, accessToken?: string) {
  const current = readSession();
  if (!current) return;
  persistSession({
    accessToken: accessToken ?? current.accessToken,
    refreshToken: current.refreshToken,
    user: {
      ...current.user,
      id: user.id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      role: user.role ?? current.user?.role,
    },
  });
}

export function formatPrice(value?: number) {
  if (value === undefined || !Number.isFinite(value)) return "Price on request";
  const rupees = value > 10000 ? value / 100 : value;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}

export function formatPaise(value?: number | string) {
  if (value === undefined || !Number.isFinite(Number(value))) return "Price on request";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) / 100);
}

export function showTitle(show: CatalogShow) {
  return show.title ?? show.name ?? "Experience";
}

export type AdminCity = {
  id: string;
  name: string;
  slug: string;
  active?: boolean;
};

export type AdminFeeSetting = {
  id?: string;
  platformFeePaise: number;
  gstBasisPoints: number;
  active?: boolean;
};

export type AdminBookingPayment = {
  id: string;
  status: string;
  amountPaise: string | number;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
} | null;

export type AdminBooking = {
  id: string;
  status?: string;
  confirmationStatus?: string;
  attendeeName?: string;
  attendeeMobile?: string;
  attendeeEmail?: string | null;
  quantity?: number;
  ticketTotalPaise?: string | number;
  platformFeePaise?: string | number;
  gstPaise?: string | number;
  totalPaise?: string | number;
  ticketReference?: string;
  createdAt?: string;
  showtime?: {
    id?: string;
    startsAt?: string;
    show?: { id?: string; title?: string; name?: string };
  };
  ticketType?: { id?: string; name?: string };
  user?: { id?: string; name?: string; email?: string };
  payment: AdminBookingPayment;
};

export type AdminBookingsResponse = {
  meta: {
    dateFilterField: string;
    from: string | null;
    to: string | null;
  };
  bookings: AdminBooking[];
};

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

export async function getMyProfile(token: string): Promise<{ user: ProfileUser }> {
  return apiRequest<{ user: ProfileUser }>("auth/me", { headers: authHeaders(token) });
}

export async function updateMyProfile(
  token: string,
  body: { email?: string; mobile?: string },
): Promise<{ user: ProfileUser; accessToken?: string }> {
  return apiRequest<{ user: ProfileUser; accessToken?: string }>("auth/me", {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
}

export async function getMyTickets(token: string): Promise<MyTicket[]> {
  const result = await apiRequest<
    MyTicket[] | { tickets?: MyTicket[]; items?: MyTicket[]; data?: MyTicket[]; bookings?: MyTicket[] }
  >("bookings/my-tickets", { headers: authHeaders(token) });
  if (Array.isArray(result)) return result;
  return result.tickets ?? result.items ?? result.bookings ?? result.data ?? [];
}

export async function getAdminCities(token: string): Promise<AdminCity[]> {
  const result = await apiRequest<AdminCity[] | { cities?: AdminCity[]; data?: AdminCity[] }>(
    "admin/cities",
    { headers: authHeaders(token) },
  );
  if (Array.isArray(result)) return result;
  return result.cities ?? result.data ?? [];
}

export type AdminVenue = {
  id: string;
  name: string;
  address?: string | null;
  cityId: string;
  active: boolean;
  city?: {
    id?: string;
    name?: string;
    slug?: string;
    active?: boolean;
  };
};

/** Active venues with city for the show-create picker (`GET /admin/venues`). */
export async function getAdminVenues(token: string): Promise<AdminVenue[]> {
  const result = await apiRequest<AdminVenue[] | { venues?: AdminVenue[]; data?: AdminVenue[] }>(
    "admin/venues",
    { headers: authHeaders(token) },
  );
  if (Array.isArray(result)) return result;
  return result.venues ?? result.data ?? [];
}

export type SuperAdminVenue = {
  id: string;
  name: string;
  address?: string | null;
  cityId: string;
  active: boolean;
  city?: {
    id?: string;
    name?: string;
    slug?: string;
    active?: boolean;
  };
};

export type SuperAdminVenueWrite = {
  name: string;
  cityId: string;
  address?: string | null;
  active?: boolean;
};

export async function getSuperAdminVenues(token: string): Promise<SuperAdminVenue[]> {
  const result = await apiRequest<
    SuperAdminVenue[] | { venues?: SuperAdminVenue[]; data?: SuperAdminVenue[] }
  >("super-admin/venues", { headers: authHeaders(token) });
  if (Array.isArray(result)) return result;
  return result.venues ?? result.data ?? [];
}

export async function getSuperAdminCities(token: string): Promise<AdminCity[]> {
  const result = await apiRequest<AdminCity[] | { cities?: AdminCity[]; data?: AdminCity[] }>(
    "super-admin/cities",
    { headers: authHeaders(token) },
  );
  if (Array.isArray(result)) return result;
  return result.cities ?? result.data ?? [];
}

export async function createSuperAdminVenue(
  token: string,
  body: SuperAdminVenueWrite,
): Promise<SuperAdminVenue> {
  return apiRequest<SuperAdminVenue>("super-admin/venues", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
}

export async function patchSuperAdminVenue(
  token: string,
  id: string,
  body: Partial<SuperAdminVenueWrite>,
): Promise<SuperAdminVenue> {
  return apiRequest<SuperAdminVenue>(`super-admin/venues/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
}

export async function getSuperAdminVendors(token: string): Promise<SuperAdminVendor[]> {
  const result = await apiRequest<
    SuperAdminVendor[] | { vendors?: SuperAdminVendor[]; data?: SuperAdminVendor[] }
  >("super-admin/vendors", { headers: authHeaders(token) });
  const list = Array.isArray(result) ? result : result.vendors ?? result.data ?? [];
  return list.map((item) => toVendorListRow(item as unknown as Record<string, unknown>));
}

export async function createSuperAdminVendor(
  token: string,
  body: CreateSuperAdminVendorBody,
): Promise<SuperAdminVendorCreated> {
  const payload = buildCreateVendorPayload(body);
  const created = await apiRequest<SuperAdminVendorCreated>("super-admin/vendors", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const row = toVendorListRow(created as unknown as Record<string, unknown>);
  return {
    ...row,
    credentials: {
      email: created.credentials?.email || row.email,
      password: created.credentials?.password ?? "",
    },
  };
}

export async function getAdminFeeSetting(token: string): Promise<AdminFeeSetting | null> {
  return apiRequest<AdminFeeSetting | null>("admin/fee-settings", {
    headers: authHeaders(token),
  });
}

export async function upsertAdminFeeSetting(
  token: string,
  body: Partial<AdminFeeSetting>,
): Promise<AdminFeeSetting> {
  return apiRequest<AdminFeeSetting>("admin/fee-settings", {
    method: "PUT",
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
}

export async function getAdminBookings(
  token: string,
  opts: { showId?: string; from?: string; to?: string } = {},
): Promise<AdminBookingsResponse> {
  const params = new URLSearchParams();
  if (opts.from) params.set("from", opts.from);
  if (opts.to) params.set("to", opts.to);
  const query = params.toString();
  const path = opts.showId
    ? `admin/shows/${encodeURIComponent(opts.showId)}/bookings${query ? `?${query}` : ""}`
    : `admin/bookings${query ? `?${query}` : ""}`;
  const result = await apiRequest<AdminBookingsResponse | AdminBooking[]>(path, {
    headers: authHeaders(token),
  });
  // Contract is `{ meta, bookings }`; guard against a bare array from older servers.
  if (Array.isArray(result)) {
    return {
      meta: { dateFilterField: "createdAt", from: opts.from ?? null, to: opts.to ?? null },
      bookings: result,
    };
  }
  return {
    meta: result.meta ?? {
      dateFilterField: "createdAt",
      from: opts.from ?? null,
      to: opts.to ?? null,
    },
    bookings: Array.isArray(result.bookings) ? result.bookings : [],
  };
}
