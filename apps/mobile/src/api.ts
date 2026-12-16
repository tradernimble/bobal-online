import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const defaultApiUrl =
  Platform.OS === "android"
    ? "http://10.0.2.2:3001/api/v1"
    : "http://localhost:3001/api/v1";

export const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? defaultApiUrl;

const ACCESS_TOKEN_KEY = "bobal.accessToken";
const REFRESH_TOKEN_KEY = "bobal.refreshToken";
const USER_KEY = "bobal.user";

export type SessionUser = {
  id?: string;
  name?: string | null;
  email?: string | null;
  mobile?: string | null;
  role?: string | null;
};

export type AuthSession = {
  accessToken: string;
  refreshToken?: string;
  user?: SessionUser | null;
};

export type Show = {
  id: string;
  name?: string;
  title?: string;
  description?: string;
  category?: string;
  city?: string;
  venueName?: string;
  venue?: { name?: string; address?: string; city?: { name?: string } };
  /** Minimum active ticket price in paise, as a decimal string. Null when none. */
  startingPricePaise?: string | number | null;
  showtimes?: Showtime[];
  published?: boolean;
};

export type Showtime = {
  id: string;
  startsAt?: string;
  endsAt?: string | null;
  startTime?: string;
  endTime?: string | null;
  dateTime?: string;
  ticketTypes?: TicketType[];
  show?: Show;
};

export type TicketType = {
  id: string;
  name: string;
  price: number;
  pricePaise?: number;
  remaining?: number;
};

export type Booking = {
  id: string;
  ticketReference?: string;
  reference?: string;
  status: string;
  totalAmount?: number;
  totalAmountPaise?: number;
  breakdown?: Record<string, number>;
  show?: Show;
  showtime?: Showtime;
  quantity?: number;
};

export type PaymentOrder = {
  keyId?: string;
  key_id?: string;
  orderId?: string;
  order_id?: string;
  amount: number;
  currency: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function getAccessToken() {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken() {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function saveSession(session: AuthSession) {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, session.accessToken);
  if (session.refreshToken) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, session.refreshToken);
  }
  if (session.user) {
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(session.user));
  }
}

export async function clearSession() {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}

function decodeBase64Url(segment: string) {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
  if (typeof globalThis.atob !== "function") return null;
  try {
    return globalThis.atob(padded);
  } catch {
    return null;
  }
}

function userFromAccessToken(token: string): SessionUser | null {
  const segment = token.split(".")[1];
  if (!segment) return null;
  const decoded = decodeBase64Url(segment);
  if (!decoded) return null;
  try {
    const payload = JSON.parse(decoded) as { sub?: string; email?: string; role?: string };
    return {
      id: payload.sub,
      email: payload.email ?? null,
      role: payload.role ?? null,
    };
  } catch {
    return null;
  }
}

async function readStoredUser() {
  const raw = await SecureStore.getItemAsync(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

function profileFrom(user?: SessionUser | null, fromToken?: SessionUser | null) {
  const name = user?.name?.trim() || fromToken?.name?.trim() || null;
  const email = user?.email?.trim() || fromToken?.email?.trim() || null;
  if (!user && !fromToken && !name && !email) return null;
  return {
    ...fromToken,
    ...user,
    name,
    email,
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const stored = await readStoredUser();
  if (stored?.name?.trim()) return profileFrom(stored);
  // Name is not in the access token. Refresh returns the user profile once
  // so an already-signed-in session can show it without a new API route.
  if (await getRefreshToken()) {
    const refreshed = await refreshSession();
    if (refreshed?.user?.name?.trim() || refreshed?.user?.email?.trim()) {
      return profileFrom(refreshed.user);
    }
  }
  const token = await getAccessToken();
  return profileFrom(stored, token ? userFromAccessToken(token) : null);
}

async function refreshSession() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;
  try {
    const response = await fetch(`${apiUrl}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) return null;
    const body = await response.json();
    const session = normalizeSession(body);
    if (session) await saveSession(session);
    return session;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  allowRefresh = true,
): Promise<T> {
  const accessToken = await getAccessToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  let response = await fetch(`${apiUrl}${path}`, { ...init, headers });
  if (response.status === 401 && allowRefresh) {
    const session = await refreshSession();
    if (session) {
      headers.set("Authorization", `Bearer ${session.accessToken}`);
      response = await fetch(`${apiUrl}${path}`, { ...init, headers });
    } else {
      await clearSession();
    }
  }

  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const message =
      body?.message ?? body?.error ?? `Request failed (${response.status})`;
    throw new ApiError(Array.isArray(message) ? message.join(", ") : message, response.status);
  }
  return body as T;
}

export function normalizeSession(body: any): AuthSession | null {
  const accessToken =
    body?.accessToken ?? body?.access_token ?? body?.tokens?.accessToken;
  if (!accessToken) return null;
  return {
    accessToken,
    refreshToken:
      body?.refreshToken ??
      body?.refresh_token ??
      body?.tokens?.refreshToken,
    user: body?.user as SessionUser | undefined,
  };
}

export async function register(input: {
  name: string;
  email: string;
  mobile: string;
  password: string;
}) {
  const body = await apiRequest<any>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  }, false);
  return normalizeSession(body);
}

export async function login(email: string, password: string) {
  const body = await apiRequest<any>(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    },
    false,
  );
  return normalizeSession(body);
}

export async function fetchShows(params: {
  city?: string;
  category?: string;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params.city) query.set("city", params.city);
  if (params.category) query.set("category", params.category);
  if (params.search) query.set("search", params.search);
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : "";
  const body = await apiRequest<any>(`/catalog/shows${suffix}`);
  return (Array.isArray(body) ? body : body?.items ?? body?.data ?? []) as Show[];
}

export async function fetchShow(id: string) {
  return apiRequest<Show>(`/catalog/shows/${encodeURIComponent(id)}`);
}

export async function createBooking(input: {
  showtimeId: string;
  ticketTypeId: string;
  quantity: number;
  attendeeName: string;
  attendeeMobile: string;
  attendeeEmail?: string;
}) {
  return apiRequest<Booking>("/bookings", {
    method: "POST",
    body: JSON.stringify({
      showtimeId: input.showtimeId,
      ticketTypeId: input.ticketTypeId,
      quantity: input.quantity,
      attendeeName: input.attendeeName,
      attendeeMobile: input.attendeeMobile,
      attendeeEmail: input.attendeeEmail,
    }),
  });
}

export async function createPaymentOrder(bookingId: string) {
  const body = await apiRequest<any>(`/payments/bookings/${encodeURIComponent(bookingId)}/order`, {
    method: "POST",
  });
  return {
    keyId: body.keyId ?? body.key_id,
    orderId: body.orderId ?? body.order_id ?? body.order?.id,
    amount: body.amount ?? body.order?.amount,
    currency: body.currency ?? body.order?.currency ?? "INR",
  } as PaymentOrder;
}

export async function verifyPayment(input: {
  bookingId: string;
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}) {
  return apiRequest<Booking>("/payments/verify", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function fetchMyTickets() {
  const body = await apiRequest<any>("/bookings/my-tickets");
  return (Array.isArray(body) ? body : body?.items ?? body?.data ?? []) as Booking[];
}
