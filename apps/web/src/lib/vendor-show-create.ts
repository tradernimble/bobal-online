import {
  isAdminSession,
  isFullAdminSession,
  isShowCreateOnlyAdmin,
  type AdminVenue,
  type AuthSession,
} from "./api";
import { wallClockToIso } from "./show-time";

export { isAdminSession, isFullAdminSession, isShowCreateOnlyAdmin };

export const VENDOR_EMPTY_VENUES_COPY = "A super admin must add a venue first.";

export const VENDOR_CREATE_INTRO =
  "Add a show at an existing venue. Pick the venue, set showtimes and tickets, then create.";

export type AdminConsoleSurface = "catalog" | "vendor-create" | "gate";

/** `/admin` mounts the full catalog only for `admin` + `adminCapability === "full"`. */
export function adminConsoleSurface(
  session: AuthSession | null | undefined,
): AdminConsoleSurface {
  if (isFullAdminSession(session)) return "catalog";
  if (isShowCreateOnlyAdmin(session)) return "vendor-create";
  return "gate";
}

export type VendorShowCreateInput = {
  title?: unknown;
  category?: unknown;
  venueId?: unknown;
  description?: unknown;
  venueName?: unknown;
  cityId?: unknown;
  password?: unknown;
  published?: unknown;
};

/** POST /admin/shows body: title, category, venueId, optional description. Never published: true. */
export function buildVendorShowCreatePayload(input: VendorShowCreateInput): {
  title: string;
  category: string;
  venueId: string;
  description?: string;
} {
  const payload: {
    title: string;
    category: string;
    venueId: string;
    description?: string;
  } = {
    title: String(input.title ?? "").trim(),
    category: String(input.category ?? "").trim(),
    venueId: String(input.venueId ?? "").trim(),
  };
  const description = String(input.description ?? "").trim();
  if (description) payload.description = description;
  return payload;
}

/** Create-completion publish. Body is exactly `{ published: true }`. */
export function buildVendorPublishBody(): { published: true } {
  return { published: true };
}

export function buildVendorShowtimePayload(input: {
  showId: string;
  startsAt: string;
  endsAt?: string | null;
}): { showId: string; startsAt: string; endsAt?: string } {
  const payload: { showId: string; startsAt: string; endsAt?: string } = {
    showId: input.showId,
    startsAt: wallClockToIso(input.startsAt),
  };
  const endsAt = String(input.endsAt ?? "").trim();
  if (endsAt) payload.endsAt = wallClockToIso(endsAt);
  return payload;
}

export function rupeesToPaise(value: string | number): number {
  return Math.round(Number(value || 0) * 100);
}

/** POST /admin/ticket-types. Does not send `remaining`. */
export function buildVendorTicketTypePayload(input: {
  showtimeId: string;
  name: string;
  priceRupees: string | number;
  inventory: string | number;
  remaining?: unknown;
}): {
  showtimeId: string;
  name: string;
  pricePaise: number;
  inventory: number;
} {
  return {
    showtimeId: input.showtimeId,
    name: String(input.name ?? "").trim() || "General",
    pricePaise: rupeesToPaise(input.priceRupees),
    inventory: Number(input.inventory),
  };
}

export type VenuePickerOption = { value: string; label: string };

/** Map GET /admin/venues rows to select options. Inactive venues are omitted. */
export function venuePickerOptions(venues: AdminVenue[]): VenuePickerOption[] {
  return venues
    .filter((venue) => venue.active !== false && Boolean(venue.id))
    .map((venue) => {
      const cityName = venue.city?.name?.trim();
      return {
        value: venue.id,
        label: cityName ? `${venue.name} — ${cityName}` : venue.name,
      };
    });
}

export type VendorTicketDraft = {
  name: string;
  priceRupees: string;
  inventory: string;
  active?: boolean;
};

export type VendorShowtimeDraft = {
  startsAt: string;
  endsAt?: string;
  active?: boolean;
  tickets: VendorTicketDraft[];
};

export function vendorCreateValidationError(input: {
  title: string;
  category: string;
  venueId: string;
  venuesAvailable: boolean;
  showtimes: VendorShowtimeDraft[];
}): string | null {
  if (!input.venuesAvailable) return VENDOR_EMPTY_VENUES_COPY;
  if (!input.title.trim()) return "Show name is required.";
  if (!input.category.trim()) return "Category is required.";
  if (!input.venueId.trim()) return "Select a venue.";

  const slots = input.showtimes.filter((slot) => slot.active !== false && slot.startsAt.trim());
  if (!slots.length) {
    return "Add at least one active showtime with a start time.";
  }

  for (const slot of slots) {
    const tickets = slot.tickets.filter((ticket) => ticket.active !== false);
    if (!tickets.length) {
      return "Each active showtime needs at least one active ticket type.";
    }
    for (const ticket of tickets) {
      if (!ticket.name.trim()) return "Ticket type name is required.";
      const price = Number(ticket.priceRupees);
      const inventory = Number(ticket.inventory);
      if (!Number.isFinite(price) || price < 0) {
        return "Ticket price must be a non-negative number.";
      }
      if (!Number.isInteger(inventory) || inventory < 0) {
        return "Inventory must be a non-negative whole number.";
      }
    }
  }

  const hasSellableTicket = slots.some((slot) =>
    slot.tickets.some((ticket) => {
      if (ticket.active === false) return false;
      const inventory = Number(ticket.inventory);
      return ticket.name.trim() && Number.isFinite(inventory) && inventory > 0;
    }),
  );
  if (!hasSellableTicket) {
    return "Cannot publish: add at least one active ticket type with inventory greater than 0.";
  }
  return null;
}
