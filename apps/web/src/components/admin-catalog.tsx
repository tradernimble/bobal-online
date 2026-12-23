"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { catalogCategories } from "@bobal/shared";
import {
  apiRequest,
  clearSession,
  formatPaise,
  getAdminBookings,
  getAdminCities,
  isAdminSession,
  isFullAdminSession,
  isShowCreateOnlyAdmin,
  mediaSrc,
  readSession,
  showTitle,
  type AdminBooking,
  type AdminCity,
  type AuthSession,
  type CatalogShow,
} from "@/lib/api";
import { DateTimeField } from "@/components/date-time-field";
import { VendorShowCreate } from "@/components/vendor-show-create";
import { SignOutConfirm } from "@/components/sign-out-confirm";
import { isoToWallClockInput, wallClockToIso } from "@/lib/show-time";

const categoryLabels: Record<string, string> = {
  theatres: "Theatres",
  movies: "Movies",
  "eco-retreats": "Eco-retreats",
  resorts: "Resorts",
  water: "Water",
};

type AdminSection = "shows" | "cities" | "bookings";

type PendingImage = { key: string; file: File; url: string };

function showMediaList(show: CatalogShow | null): string[] {
  if (!show) return [];
  if (show.mediaUrls?.length) return show.mediaUrls.filter((url): url is string => Boolean(url));
  const single = show.mediaUrl ?? show.imageUrl ?? show.coverImageUrl;
  return single ? [single] : [];
}

interface AdminCatalogResponse {
  shows?: CatalogShow[];
  items?: CatalogShow[];
  data?: CatalogShow[];
}

type TicketDraft = {
  key: string;
  id?: string;
  name: string;
  priceRupees: string;
  inventory: string;
  active: boolean;
};

type ShowtimeDraft = {
  key: string;
  id?: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
  tickets: TicketDraft[];
};

function resourceId(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as { id?: string; data?: { id?: string } };
  return record.id ?? record.data?.id;
}

const MAX_SHOW_IMAGE_BYTES = 12 * 1024 * 1024;

function localDateTime(value?: string) {
  return isoToWallClockInput(value);
}

function draftKey(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function emptyTicket(): TicketDraft {
  return {
    key: draftKey("ticket"),
    name: "General",
    priceRupees: "100",
    inventory: "50",
    active: true,
  };
}

function emptyShowtime(): ShowtimeDraft {
  return {
    key: draftKey("slot"),
    startsAt: "",
    endsAt: "",
    active: true,
    tickets: [emptyTicket()],
  };
}

function showtimesFromShow(show: CatalogShow | null): ShowtimeDraft[] {
  const slots = show?.showtimes;
  if (!slots?.length) return [emptyShowtime()];
  return slots.map((slot) => {
    const tickets = slot.ticketTypes ?? slot.tickets ?? [];
    return {
      key: slot.id || draftKey("slot"),
      id: slot.id,
      startsAt: localDateTime(slot.startsAt ?? slot.dateTime),
      endsAt: localDateTime(slot.endsAt ?? undefined),
      active: slot.active !== false,
      tickets: tickets.length
        ? tickets.map((ticket) => {
            const rawPrice =
              "pricePaise" in ticket
                ? ticket.pricePaise
                : "priceInPaise" in ticket
                  ? (ticket as { priceInPaise?: number | string }).priceInPaise
                  : undefined;
            const pricePaise = Number(rawPrice ?? 0);
            return {
              key: ticket.id || draftKey("ticket"),
              id: ticket.id,
              name: ticket.name || "General",
              priceRupees: String(Number.isFinite(pricePaise) ? pricePaise / 100 : 100),
              inventory: String(ticket.inventory ?? ticket.remaining ?? 50),
              active: ticket.active !== false,
            };
          })
        : [emptyTicket()],
    };
  });
}

function publishReadinessError(slots: ShowtimeDraft[]): string | null {
  const withTime = slots.filter((slot) => slot.active && slot.startsAt.trim());
  if (!withTime.length) {
    return "Cannot publish: add at least one active showtime with a start time.";
  }
  const hasSellableTicket = withTime.some((slot) =>
    slot.tickets.some((ticket) => {
      if (!ticket.active) return false;
      const inventory = Number(ticket.inventory);
      return ticket.name.trim() && Number.isFinite(inventory) && inventory > 0;
    }),
  );
  if (!hasSellableTicket) {
    return "Cannot publish: add at least one active ticket type with inventory greater than 0.";
  }
  return null;
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatDateTime(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
}

export function AdminCatalog() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [section, setSection] = useState<AdminSection>("shows");
  const [shows, setShows] = useState<CatalogShow[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState<CatalogShow | null>(null);
  const [cities, setCities] = useState<AdminCity[]>([]);
  const [selectedCityId, setSelectedCityId] = useState("");
  const [showtimes, setShowtimes] = useState<ShowtimeDraft[]>([emptyShowtime()]);
  const [venueActive, setVenueActive] = useState(true);
  const [keptMedia, setKeptMedia] = useState<string[]>([]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [draftShowId, setDraftShowId] = useState<string | null>(null);
  const [cityEditing, setCityEditing] = useState<AdminCity | null>(null);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [bookingShowId, setBookingShowId] = useState("");
  const [bookingFrom, setBookingFrom] = useState("");
  const [bookingTo, setBookingTo] = useState("");
  const [bookingsLoading, setBookingsLoading] = useState(false);

  const editCity = typeof editing?.venue?.city === "object" ? editing.venue.city : undefined;
  const initialCityId = editCity
    ? editCity.id ?? cities.find((item) => item.slug === editCity.slug)?.id
    : undefined;

  const activeCities = useMemo(
    () => cities.filter((city) => city.active !== false),
    [cities],
  );

  const loadCities = useCallback(async (token: string) => {
    const list = await getAdminCities(token);
    setCities(list);
    return list;
  }, []);

  const loadShows = useCallback(async (token: string) => {
    const result = await apiRequest<CatalogShow[] | AdminCatalogResponse>("admin/shows", {
      headers: { Authorization: `Bearer ${token}` },
    });
    setShows(Array.isArray(result) ? result : result.shows ?? result.items ?? result.data ?? []);
  }, []);

  const loadBookings = useCallback(
    async (token: string, filters?: { showId?: string; from?: string; to?: string }) => {
      setBookingsLoading(true);
      try {
        const result = await getAdminBookings(token, {
          showId: filters?.showId || undefined,
          from: filters?.from || undefined,
          to: filters?.to || undefined,
        });
        setBookings(result.bookings);
      } finally {
        setBookingsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    setSession(readSession());
  }, []);

  useEffect(() => {
    if (!isFullAdminSession(session) || !session?.accessToken) return;
    const token = session.accessToken;
    void (async () => {
      try {
        await Promise.all([loadShows(token), loadCities(token)]);
        setError("");
      } catch (reason) {
        setShows([]);
        setError(reason instanceof Error ? reason.message : "Unable to load admin data.");
      }
    })();
  }, [session, loadShows, loadCities]);

  useEffect(() => {
    setSelectedCityId(initialCityId ?? activeCities[0]?.id ?? cities[0]?.id ?? "");
  }, [initialCityId, activeCities, cities]);

  useEffect(() => {
    setShowtimes(showtimesFromShow(editing));
    setVenueActive(editing?.venue?.active !== false);
    setKeptMedia(showMediaList(editing));
    setPendingImages((current) => {
      current.forEach((item) => URL.revokeObjectURL(item.url));
      return [];
    });
  }, [editing]);

  function beginEdit(show: CatalogShow) {
    setDraftShowId(null);
    setEditing(show);
    setSection("shows");
    setError("");
    setMessage("");
  }

  function cancelEdit() {
    setDraftShowId(null);
    setEditing(null);
    setShowtimes([emptyShowtime()]);
    setVenueActive(true);
    setError("");
    setMessage("");
  }

  function updateShowtime(key: string, patch: Partial<ShowtimeDraft>) {
    setShowtimes((current) =>
      current.map((slot) => (slot.key === key ? { ...slot, ...patch } : slot)),
    );
  }

  function updateTicket(slotKey: string, ticketKey: string, patch: Partial<TicketDraft>) {
    setShowtimes((current) =>
      current.map((slot) => {
        if (slot.key !== slotKey) return slot;
        return {
          ...slot,
          tickets: slot.tickets.map((ticket) =>
            ticket.key === ticketKey ? { ...ticket, ...patch } : ticket,
          ),
        };
      }),
    );
  }

  async function setResourceActive(
    path: string,
    active: boolean,
  ): Promise<void> {
    if (!session?.accessToken) throw new Error("Sign in required.");
    await apiRequest(path, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${session.accessToken}` },
      body: JSON.stringify({ active }),
    });
  }

  async function toggleVenueActive() {
    const venueId = editing?.venue?.id ?? editing?.venueId;
    if (!venueId || !session?.accessToken) return;
    const next = !venueActive;
    setPending(true);
    setError("");
    setMessage("");
    try {
      await setResourceActive(`admin/venues/${encodeURIComponent(venueId)}`, next);
      setVenueActive(next);
      setEditing((current) =>
        current
          ? {
              ...current,
              venue: current.venue
                ? { ...current.venue, active: next }
                : { id: venueId, active: next },
            }
          : current,
      );
      setMessage(next ? "Venue reactivated." : "Venue deactivated (hidden from public catalog).");
      await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update venue.");
    } finally {
      setPending(false);
    }
  }

  async function removeOrDeactivateShowtime(slot: ShowtimeDraft) {
    setError("");
    setMessage("");
    if (!slot.id) {
      setShowtimes((current) => {
        const next = current.filter((item) => item.key !== slot.key);
        return next.length ? next : [emptyShowtime()];
      });
      return;
    }
    setPending(true);
    try {
      await setResourceActive(`admin/showtimes/${encodeURIComponent(slot.id)}`, false);
      setShowtimes((current) =>
        current.map((item) => (item.key === slot.key ? { ...item, active: false } : item)),
      );
      setMessage("Showtime deactivated.");
      if (session?.accessToken) await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to deactivate showtime.");
    } finally {
      setPending(false);
    }
  }

  async function reactivateShowtime(slot: ShowtimeDraft) {
    if (!slot.id) {
      updateShowtime(slot.key, { active: true });
      return;
    }
    setPending(true);
    setError("");
    setMessage("");
    try {
      await setResourceActive(`admin/showtimes/${encodeURIComponent(slot.id)}`, true);
      updateShowtime(slot.key, { active: true });
      setMessage("Showtime reactivated.");
      if (session?.accessToken) await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to reactivate showtime.");
    } finally {
      setPending(false);
    }
  }

  async function removeOrDeactivateTicket(slotKey: string, ticket: TicketDraft) {
    setError("");
    setMessage("");
    if (!ticket.id) {
      setShowtimes((current) =>
        current.map((slot) => {
          if (slot.key !== slotKey) return slot;
          const tickets = slot.tickets.filter((row) => row.key !== ticket.key);
          return { ...slot, tickets: tickets.length ? tickets : [emptyTicket()] };
        }),
      );
      return;
    }
    setPending(true);
    try {
      await setResourceActive(`admin/ticket-types/${encodeURIComponent(ticket.id)}`, false);
      updateTicket(slotKey, ticket.key, { active: false });
      setMessage("Ticket type deactivated.");
      if (session?.accessToken) await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to deactivate ticket type.");
    } finally {
      setPending(false);
    }
  }

  async function reactivateTicket(slotKey: string, ticket: TicketDraft) {
    if (!ticket.id) {
      updateTicket(slotKey, ticket.key, { active: true });
      return;
    }
    setPending(true);
    setError("");
    setMessage("");
    try {
      await setResourceActive(`admin/ticket-types/${encodeURIComponent(ticket.id)}`, true);
      updateTicket(slotKey, ticket.key, { active: true });
      setMessage("Ticket type reactivated.");
      if (session?.accessToken) await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to reactivate ticket type.");
    } finally {
      setPending(false);
    }
  }

  async function saveShow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.accessToken) return;
    setPending(true);
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const city = cities.find((item) => item.id === fields.cityId);
    const publishImmediately = fields.publishImmediately === "on";

    try {
      if (!city?.id) throw new Error("Select a city. Create one under Cities if the list is empty.");

      const slotsToSave = showtimes.filter((slot) => slot.startsAt.trim());
      if (!slotsToSave.some((slot) => slot.active)) {
        throw new Error("Add at least one active showtime with a start time.");
      }
      for (const slot of slotsToSave) {
        if (!slot.active) continue;
        if (!slot.tickets.filter((ticket) => ticket.active).length) {
          throw new Error("Each active showtime needs at least one active ticket type.");
        }
        for (const ticket of slot.tickets) {
          if (!ticket.active) continue;
          if (!ticket.name.trim()) throw new Error("Ticket type name is required.");
          const price = Number(ticket.priceRupees);
          const inventory = Number(ticket.inventory);
          if (!Number.isFinite(price) || price < 0) throw new Error("Ticket price must be a non-negative number.");
          if (!Number.isInteger(inventory) || inventory < 0) {
            throw new Error("Inventory must be a non-negative whole number.");
          }
        }
      }

      if (publishImmediately) {
        const readiness = publishReadinessError(slotsToSave);
        if (readiness) throw new Error(readiness);
      }

      const tokenHeaders = { Authorization: `Bearer ${session.accessToken}` };
      const existingVenueId = editing?.venue?.id ?? editing?.venueId;
      const venue = await apiRequest<{ id: string }>(
        existingVenueId ? `admin/venues/${encodeURIComponent(existingVenueId)}` : "admin/venues",
        {
          method: existingVenueId ? "PATCH" : "POST",
          headers: tokenHeaders,
          body: JSON.stringify({
            name: fields.venueName,
            address: fields.address || undefined,
            cityId: city.id,
            active: venueActive,
          }),
        },
      );
      const venueId = resourceId(venue) ?? existingVenueId;
      if (!venueId) throw new Error("The venue API did not return an ID.");

      const existingShowId = editing?.id ?? draftShowId ?? undefined;
      const showPayload = {
        title: fields.title,
        category: fields.category,
        description: fields.description,
        venueId,
        ...(existingShowId ? { mediaUrls: keptMedia } : {}),
      };
      const savedShow = await apiRequest<{ id: string }>(
        existingShowId ? `admin/shows/${encodeURIComponent(existingShowId)}` : "admin/shows",
        {
          method: existingShowId ? "PATCH" : "POST",
          headers: tokenHeaders,
          body: JSON.stringify(showPayload),
        },
      );
      const showId = resourceId(savedShow) ?? existingShowId;
      if (!showId) throw new Error("The show API did not return an ID.");
      if (!editing) setDraftShowId(showId);

      if (pendingImages.length) {
        const imageBody = new FormData();
        pendingImages.forEach((item) => imageBody.append("images", item.file));
        try {
          await apiRequest(`admin/shows/${encodeURIComponent(showId)}/images`, {
            method: "POST",
            headers: tokenHeaders,
            body: imageBody,
          });
        } catch (reason) {
          const apiMessage = reason instanceof Error ? reason.message : "Image upload failed.";
          const notice = apiMessage.toLowerCase().includes("large") || apiMessage.toLowerCase().includes("size")
            ? "This image is too large. Upload a lower-resolution image under 12MB."
            : `The image was not saved. ${apiMessage}`;
          window.alert(notice);
          throw new Error(`Show saved, but images were not stored: ${notice}`);
        }
      }

      for (const slot of slotsToSave) {
        const showtimePayload = {
          showId,
          startsAt: wallClockToIso(slot.startsAt),
          endsAt: slot.endsAt.trim() ? wallClockToIso(slot.endsAt) : null,
          active: slot.active,
        };
        const savedSlot = await apiRequest<{ id: string }>(
          slot.id ? `admin/showtimes/${encodeURIComponent(slot.id)}` : "admin/showtimes",
          {
            method: slot.id ? "PATCH" : "POST",
            headers: tokenHeaders,
            body: JSON.stringify(showtimePayload),
          },
        );
        const showtimeId = resourceId(savedSlot) ?? slot.id;
        if (!showtimeId) throw new Error("The showtime API did not return an ID.");

        for (const ticket of slot.tickets) {
          const inventory = Number(ticket.inventory);
          const ticketPayload = {
            showtimeId,
            name: ticket.name.trim() || "General",
            pricePaise: Math.round(Number(ticket.priceRupees || 0) * 100),
            inventory: Number.isFinite(inventory) ? inventory : 0,
            remaining: Number.isFinite(inventory) ? inventory : 0,
            active: ticket.active,
          };
          await apiRequest(
            ticket.id
              ? `admin/ticket-types/${encodeURIComponent(ticket.id)}`
              : "admin/ticket-types",
            {
              method: ticket.id ? "PATCH" : "POST",
              headers: tokenHeaders,
              body: JSON.stringify(ticketPayload),
            },
          );
        }
      }

      if (publishImmediately) {
        try {
          await apiRequest(`admin/shows/${encodeURIComponent(showId)}`, {
            method: "PATCH",
            headers: tokenHeaders,
            body: JSON.stringify({ published: true }),
          });
        } catch (reason) {
          const apiMessage = reason instanceof Error ? reason.message : "Publish failed.";
          throw new Error(`Show saved, but publish was rejected: ${apiMessage}`);
        }
      }

      setMessage(
        editing
          ? publishImmediately
            ? "Show, showtimes, and tickets saved and published."
            : "Show, showtimes, and tickets updated."
          : publishImmediately
            ? "Show created and published."
            : "Show, showtimes, and tickets created.",
      );
      setPendingImages((current) => {
        current.forEach((item) => URL.revokeObjectURL(item.url));
        return [];
      });
      setKeptMedia([]);
      setDraftShowId(null);
      setEditing(null);
      setShowtimes([emptyShowtime()]);
      setVenueActive(true);
      form.reset();
      await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save show.");
    } finally {
      setPending(false);
    }
  }

  async function publish(show: CatalogShow, currentlyPublished: boolean) {
    if (!session?.accessToken) return;
    setError("");
    setMessage("");
    const nextPublished = !currentlyPublished;
    if (nextPublished) {
      const drafts = showtimesFromShow(show);
      const readiness = publishReadinessError(drafts);
      if (readiness) {
        setError(readiness);
        return;
      }
    }
    try {
      await apiRequest(`admin/shows/${encodeURIComponent(show.id)}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${session.accessToken}` },
        body: JSON.stringify({ published: nextPublished }),
      });
      setMessage(currentlyPublished ? "Show unpublished." : "Show published.");
      await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update publication status.");
    }
  }

  async function saveCity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.accessToken) return;
    setPending(true);
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const name = String(fields.name ?? "").trim();
    const slug = String(fields.slug ?? "").trim().toLowerCase() || slugify(name);
    const active = fields.active === "on";
    try {
      if (!name || !slug) throw new Error("City name and slug are required.");
      const tokenHeaders = { Authorization: `Bearer ${session.accessToken}` };
      if (cityEditing?.id) {
        await apiRequest(`admin/cities/${encodeURIComponent(cityEditing.id)}`, {
          method: "PATCH",
          headers: tokenHeaders,
          body: JSON.stringify({ name, slug, active }),
        });
        setMessage("City updated.");
      } else {
        await apiRequest("admin/cities", {
          method: "POST",
          headers: tokenHeaders,
          body: JSON.stringify({ name, slug, active }),
        });
        setMessage("City saved (upsert by slug).");
      }
      setCityEditing(null);
      form.reset();
      await loadCities(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save city.");
    } finally {
      setPending(false);
    }
  }

  async function runBookingsQuery(opts: { announce?: boolean } = {}) {
    if (!session?.accessToken) return;
    setError("");
    if (opts.announce) setMessage("");
    try {
      const fromIso = bookingFrom ? new Date(`${bookingFrom}T00:00:00`).toISOString() : undefined;
      const toIso = bookingTo ? new Date(`${bookingTo}T23:59:59.999`).toISOString() : undefined;
      await loadBookings(session.accessToken, {
        showId: bookingShowId || undefined,
        from: fromIso,
        to: toIso,
      });
      if (opts.announce) setMessage("Bookings refreshed.");
    } catch (reason) {
      setBookings([]);
      setError(reason instanceof Error ? reason.message : "Unable to load bookings.");
    }
  }

  useEffect(() => {
    if (section !== "bookings" || !isFullAdminSession(session) || !session?.accessToken) return;
    void runBookingsQuery();
    // Initial load when opening the Bookings tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, session?.accessToken, session?.user?.role]);

  if (!session?.accessToken) {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>Admin catalog</h1>
          <p>Sign in with an admin account to manage shows, cities, and bookings.</p>
          <Link className="primary-button" href="/signin">Sign in</Link>
        </section>
      </main>
    );
  }

  if (!isAdminSession(session)) {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>Admin access required</h1>
          <p className="form-error" role="alert">
            This account is signed in but is not an admin
            {session.user?.role ? ` (role: ${session.user.role})` : ""}. Sign in with an admin account
            to manage the catalog.
          </p>
          <div className="admin-form-actions">
            <Link className="primary-button" href="/signin">
              Sign in as admin
            </Link>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setConfirmSignOut(true)}
            >
              Sign out
            </button>
          </div>
        </section>
        <SignOutConfirm
          open={confirmSignOut}
          onNo={() => setConfirmSignOut(false)}
          onYes={() => {
            clearSession();
            setSession(null);
            setConfirmSignOut(false);
            window.location.assign("/");
          }}
        />
      </main>
    );
  }

  if (isShowCreateOnlyAdmin(session)) {
    return <VendorShowCreate />;
  }

  return (
    <main id="main-content" className="admin-page">
      <header className="admin-header">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <div>
          <span>Catalog administration</span>
          <button
            type="button"
            className="text-button"
            onClick={() => setConfirmSignOut(true)}
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="admin-content">
        <section className="admin-intro">
          <p className="eyebrow dark-eyebrow">ADMIN</p>
          <h1>Manage experiences</h1>
          <p>Create shows with multiple showtimes and ticket types, manage cities, and review bookings.</p>
        </section>

        <nav className="admin-tabs" aria-label="Admin sections">
          {(
            [
              ["shows", "Shows"],
              ["cities", "Cities"],
              ["bookings", "Bookings"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`admin-tab ${section === id ? "is-active" : ""}`}
              onClick={() => {
                setSection(id);
                setError("");
                setMessage("");
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        {error && <p className="form-error admin-banner" role="alert">{error}</p>}
        {message && <p className="form-success admin-banner" role="status">{message}</p>}

        {section === "shows" && (
          <div className="admin-layout">
            <form className="admin-form" onSubmit={saveShow} key={editing?.id ?? "new"}>
              <h2>{editing ? "Edit show" : "Create a show"}</h2>
              <label>
                Show name
                <input name="title" defaultValue={editing ? showTitle(editing) : ""} required />
              </label>
              <label>
                Category
                <select name="category" defaultValue={editing?.category ?? "theatres"}>
                  {catalogCategories.map((category) => (
                    <option value={category} key={category}>
                      {categoryLabels[category]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                City
                <select
                  name="cityId"
                  value={selectedCityId}
                  onChange={(event) => setSelectedCityId(event.target.value)}
                  required
                >
                  {!activeCities.length && <option value="">No cities — create one first</option>}
                  {activeCities.map((city) => (
                    <option value={city.id} key={city.id}>
                      {city.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Venue
                <input
                  name="venueName"
                  defaultValue={editing?.venueName ?? editing?.venue?.name ?? ""}
                  required
                />
              </label>
              <label>
                Venue address
                <input name="address" defaultValue={editing?.venue?.address ?? ""} />
              </label>
              {editing && (editing.venue?.id || editing.venueId) && (
                <div className="admin-fields-row">
                  <p className="admin-hint" style={{ margin: 0 }}>
                    Venue status:{" "}
                    <span className={`status-pill ${venueActive ? "is-published" : "is-inactive"}`}>
                      {venueActive ? "Active" : "Inactive"}
                    </span>
                    {!venueActive && " — hidden from public catalog"}
                  </p>
                  <div className="admin-inline-actions">
                    <button
                      type="button"
                      className="text-button"
                      disabled={pending}
                      onClick={() => void toggleVenueActive()}
                    >
                      {venueActive ? "Deactivate venue" : "Reactivate venue"}
                    </button>
                  </div>
                </div>
              )}
              <label>
                Description
                <textarea
                  name="description"
                  rows={4}
                  defaultValue={editing?.description ?? ""}
                  required
                />
              </label>
              <label>
                Show images
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    if (!files.length) return;
                    const oversized = files.filter((file) => file.size > MAX_SHOW_IMAGE_BYTES);
                    if (oversized.length) {
                      window.alert(
                        `${oversized.map((file) => file.name).join(", ")} is larger than 12MB. Upload a lower-resolution image. Files up to 12MB are accepted.`,
                      );
                    }
                    const accepted = files.filter((file) => file.size <= MAX_SHOW_IMAGE_BYTES);
                    if (!accepted.length) return;
                    setPendingImages((current) => [
                      ...current,
                      ...accepted.map((file) => ({
                        key: draftKey("img"),
                        file,
                        url: URL.createObjectURL(file),
                      })),
                    ]);
                  }}
                />
              </label>
              <p className="admin-hint">
                Upload one or more images up to 12MB. The first image is the one on the show card. A URL is not required.
              </p>
              {(keptMedia.length > 0 || pendingImages.length > 0) && (
                <div className="admin-fields-row" style={{ marginTop: 12 }}>
                  {keptMedia.map((url, index) => (
                    <div key={url}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mediaSrc(url)} alt="" style={{ width: "100%", height: 96, objectFit: "cover", borderRadius: 8 }} />
                      <div className="admin-inline-actions">
                        {index === 0 ? <span className="admin-hint">Card image</span> : null}
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setKeptMedia((current) => current.filter((item) => item !== url))}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  {pendingImages.map((item, index) => (
                    <div key={item.key}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.url} alt="" style={{ width: "100%", height: 96, objectFit: "cover", borderRadius: 8 }} />
                      <div className="admin-inline-actions">
                        {keptMedia.length === 0 && index === 0 ? <span className="admin-hint">Card image</span> : null}
                        <button
                          type="button"
                          className="text-button"
                          onClick={() =>
                            setPendingImages((current) => {
                              const target = current.find((image) => image.key === item.key);
                              if (target) URL.revokeObjectURL(target.url);
                              return current.filter((image) => image.key !== item.key);
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="admin-slot-header">
                <h3>Showtimes & tickets</h3>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setShowtimes((current) => [...current, emptyShowtime()])}
                >
                  Add showtime
                </button>
              </div>
              <p className="admin-hint">
                Inactive showtimes and ticket types stay visible so you can reactivate them. Remove
                soft-deactivates persisted rows (`active: false`), not hard delete.
              </p>

              {showtimes.map((slot, slotIndex) => (
                <fieldset
                  className={`admin-slot${slot.active ? "" : " is-inactive"}`}
                  key={slot.key}
                >
                  <legend>
                    Showtime {slotIndex + 1}
                    {!slot.active ? " (inactive)" : ""}
                  </legend>
                  <div className="admin-fields-row">
                    <label>
                      Starts at
                      <DateTimeField
                        ariaLabel={`Showtime ${slotIndex + 1} start`}
                        value={slot.startsAt}
                        onChange={(startsAt) => updateShowtime(slot.key, { startsAt })}
                        required={slot.active && slotIndex === 0}
                        disabled={!slot.active}
                      />
                    </label>
                    <label>
                      Ends at (optional)
                      <DateTimeField
                        ariaLabel={`Showtime ${slotIndex + 1} end`}
                        value={slot.endsAt}
                        onChange={(endsAt) => updateShowtime(slot.key, { endsAt })}
                        disabled={!slot.active}
                      />
                    </label>
                  </div>
                  <div className="admin-inline-actions">
                    {slot.active ? (
                      (showtimes.filter((item) => item.active).length > 1 || slot.id) && (
                        <button
                          type="button"
                          className="text-button"
                          disabled={pending}
                          onClick={() => void removeOrDeactivateShowtime(slot)}
                        >
                          {slot.id ? "Deactivate showtime" : "Remove showtime"}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className="text-button"
                        disabled={pending}
                        onClick={() => void reactivateShowtime(slot)}
                      >
                        Reactivate showtime
                      </button>
                    )}
                  </div>

                  {slot.tickets.map((ticket, ticketIndex) => (
                    <div
                      className={`admin-ticket${ticket.active ? "" : " is-inactive"}`}
                      key={ticket.key}
                    >
                      <div className="admin-fields-row">
                        <label>
                          Ticket type
                          {!ticket.active ? " (inactive)" : ""}
                          <input
                            value={ticket.name}
                            onChange={(event) =>
                              updateTicket(slot.key, ticket.key, { name: event.target.value })
                            }
                            required={slot.active && ticket.active}
                            disabled={!ticket.active}
                          />
                        </label>
                        <label>
                          Price (₹)
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={ticket.priceRupees}
                            onChange={(event) =>
                              updateTicket(slot.key, ticket.key, { priceRupees: event.target.value })
                            }
                            required={slot.active && ticket.active}
                            disabled={!ticket.active}
                          />
                        </label>
                      </div>
                      <div className="admin-fields-row">
                        <label>
                          Inventory
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={ticket.inventory}
                            onChange={(event) =>
                              updateTicket(slot.key, ticket.key, { inventory: event.target.value })
                            }
                            required={slot.active && ticket.active}
                            disabled={!ticket.active}
                          />
                        </label>
                        <div className="admin-inline-actions">
                          {ticket.active ? (
                            <>
                              {(slot.tickets.filter((row) => row.active).length > 1 || ticket.id) && (
                                <button
                                  type="button"
                                  className="text-button"
                                  disabled={pending}
                                  onClick={() => void removeOrDeactivateTicket(slot.key, ticket)}
                                >
                                  {ticket.id ? "Deactivate ticket" : "Remove ticket"}
                                </button>
                              )}
                              {ticketIndex === slot.tickets.length - 1 && slot.active && (
                                <button
                                  type="button"
                                  className="text-button"
                                  onClick={() =>
                                    setShowtimes((current) =>
                                      current.map((item) =>
                                        item.key === slot.key
                                          ? { ...item, tickets: [...item.tickets, emptyTicket()] }
                                          : item,
                                      ),
                                    )
                                  }
                                >
                                  Add ticket type
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              type="button"
                              className="text-button"
                              disabled={pending}
                              onClick={() => void reactivateTicket(slot.key, ticket)}
                            >
                              Reactivate ticket
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </fieldset>
              ))}

              <label className="checkbox-field">
                <input
                  name="publishImmediately"
                  type="checkbox"
                  defaultChecked={editing?.published ?? editing?.isPublished ?? false}
                />
                <span>Publish this show</span>
              </label>
              <p className="admin-hint">
                Publish requires ≥1 showtime and ≥1 ticket type with inventory &gt; 0. API 400 messages are shown if the gate fails.
              </p>

              <div className="admin-form-actions">
                <button className="primary-button" type="submit" disabled={pending}>
                  {pending ? "Saving…" : editing ? "Save changes" : "Create show"}
                </button>
                {editing && (
                  <button className="secondary-button" type="button" onClick={cancelEdit}>
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <section className="admin-list">
              <h2>Shows</h2>
              {shows.length ? (
                shows.map((show) => {
                  const published = Boolean(show.published ?? show.isPublished);
                  const venueIsActive = show.venue?.active !== false;
                  const activeSlots =
                    show.showtimes?.filter((slot) => slot.active !== false).length ?? 0;
                  const inactiveSlots =
                    (show.showtimes?.length ?? 0) - activeSlots;
                  return (
                    <article className="admin-show" key={show.id}>
                      <div>
                        <h3>{showTitle(show)}</h3>
                        <p>
                          {show.venue?.name ?? show.venueName ?? show.city ?? "Venue not specified"}
                          {activeSlots
                            ? ` · ${activeSlots} active showtime${activeSlots === 1 ? "" : "s"}`
                            : ""}
                          {inactiveSlots > 0
                            ? ` · ${inactiveSlots} inactive`
                            : ""}
                        </p>
                        <span className={`status-pill ${published ? "is-published" : ""}`}>
                          {published ? "Published" : "Draft"}
                        </span>{" "}
                        <span
                          className={`status-pill ${venueIsActive ? "is-published" : "is-inactive"}`}
                        >
                          {venueIsActive ? "Venue active" : "Venue inactive"}
                        </span>
                      </div>
                      <div className="admin-show-actions">
                        <button className="text-button" type="button" onClick={() => beginEdit(show)}>
                          Edit
                        </button>
                        <button
                          className="text-button"
                          type="button"
                          onClick={() => void publish(show, published)}
                        >
                          {published ? "Unpublish" : "Publish"}
                        </button>
                      </div>
                    </article>
                  );
                })
              ) : (
                <p className="empty-admin">
                  No shows found. Create one here, or check that your admin token can call GET /admin/shows.
                </p>
              )}
            </section>
          </div>
        )}

        {section === "cities" && (
          <div className="admin-layout">
            <form className="admin-form" onSubmit={saveCity} key={cityEditing?.id ?? "new-city"}>
              <h2>{cityEditing ? "Edit city" : "Add city"}</h2>
              <label>
                Name
                <input
                  name="name"
                  defaultValue={cityEditing?.name ?? ""}
                  required
                  onBlur={(event) => {
                    const slugInput = event.currentTarget.form?.elements.namedItem("slug");
                    if (
                      slugInput instanceof HTMLInputElement &&
                      !slugInput.value.trim() &&
                      event.currentTarget.value.trim()
                    ) {
                      slugInput.value = slugify(event.currentTarget.value);
                    }
                  }}
                />
              </label>
              <label>
                Slug
                <input
                  name="slug"
                  defaultValue={cityEditing?.slug ?? ""}
                  placeholder="auto from name"
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                />
              </label>
              <label className="checkbox-field">
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={cityEditing?.active ?? true}
                />
                <span>Active</span>
              </label>
              <div className="admin-form-actions">
                <button className="primary-button" type="submit" disabled={pending}>
                  {pending ? "Saving…" : cityEditing ? "Save city" : "Create city"}
                </button>
                {cityEditing && (
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setCityEditing(null)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <section className="admin-list">
              <h2>Cities</h2>
              {cities.length ? (
                cities.map((city) => (
                  <article className="admin-show" key={city.id}>
                    <div>
                      <h3>{city.name}</h3>
                      <p>{city.slug}</p>
                      <span className={`status-pill ${city.active !== false ? "is-published" : ""}`}>
                        {city.active !== false ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="admin-show-actions">
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => {
                          setCityEditing(city);
                          setError("");
                          setMessage("");
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <p className="empty-admin">No cities yet. Create the first one to attach venues.</p>
              )}
            </section>
          </div>
        )}

        {section === "bookings" && (
          <section className="admin-list admin-panel">
            <h2>Bookings</h2>
            <form
              className="admin-filters"
              onSubmit={(event) => {
                event.preventDefault();
                void runBookingsQuery({ announce: true });
              }}
            >
              <label>
                Show
                <select
                  value={bookingShowId}
                  onChange={(event) => setBookingShowId(event.target.value)}
                >
                  <option value="">All shows</option>
                  {shows.map((show) => (
                    <option value={show.id} key={show.id}>
                      {showTitle(show)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                From (created)
                <input
                  type="date"
                  value={bookingFrom}
                  onChange={(event) => setBookingFrom(event.target.value)}
                />
              </label>
              <label>
                To (created)
                <input
                  type="date"
                  value={bookingTo}
                  onChange={(event) => setBookingTo(event.target.value)}
                />
              </label>
              <div className="admin-form-actions">
                <button className="primary-button" type="submit" disabled={bookingsLoading}>
                  {bookingsLoading ? "Loading…" : "Apply filters"}
                </button>
              </div>
            </form>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Created</th>
                    <th>Show / slot</th>
                    <th>Attendee</th>
                    <th>Qty</th>
                    <th>Confirmation</th>
                    <th>Payment</th>
                    <th>Total</th>
                    <th>Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.length ? (
                    bookings.map((booking) => {
                      const confirmation =
                        booking.confirmationStatus ?? booking.status ?? "—";
                      const paymentLabel = booking.payment
                        ? booking.payment.status
                        : "none";
                      const showLabel =
                        booking.showtime?.show?.title ??
                        booking.showtime?.show?.name ??
                        "—";
                      return (
                        <tr key={booking.id}>
                          <td>{formatDateTime(booking.createdAt)}</td>
                          <td>
                            <div>{showLabel}</div>
                            <div className="admin-muted">
                              {formatDateTime(booking.showtime?.startsAt)}
                            </div>
                          </td>
                          <td>
                            <div>{booking.attendeeName ?? "—"}</div>
                            <div className="admin-muted">{booking.attendeeMobile ?? ""}</div>
                          </td>
                          <td>{booking.quantity ?? "—"}</td>
                          <td>
                            <span className="status-pill">{confirmation}</span>
                          </td>
                          <td>
                            <span
                              className={`status-pill ${
                                booking.payment?.status === "captured" ? "is-published" : ""
                              }`}
                            >
                              {paymentLabel}
                            </span>
                          </td>
                          <td>{formatPaise(booking.totalPaise)}</td>
                          <td className="admin-mono">{booking.ticketReference ?? "—"}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="empty-admin">
                        {bookingsLoading
                          ? "Loading bookings…"
                          : "No bookings for this filter. Date range filters booking.createdAt."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
      <SignOutConfirm
        open={confirmSignOut}
        onNo={() => setConfirmSignOut(false)}
        onYes={() => {
          clearSession();
          setSession(null);
          setConfirmSignOut(false);
          window.location.assign("/");
        }}
      />
    </main>
  );
}
