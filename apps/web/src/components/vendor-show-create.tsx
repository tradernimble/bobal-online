"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { catalogCategories } from "@bobal/shared";
import {
  apiRequest,
  clearSession,
  getAdminVenues,
  isShowCreateOnlyAdmin,
  readSession,
  type AdminVenue,
  type AuthSession,
} from "@/lib/api";
import { DateTimeField } from "@/components/date-time-field";
import {
  VENDOR_CREATE_INTRO,
  VENDOR_EMPTY_VENUES_COPY,
  buildVendorPublishBody,
  buildVendorShowCreatePayload,
  buildVendorShowtimePayload,
  buildVendorTicketTypePayload,
  venuePickerOptions,
  vendorCreateValidationError,
} from "@/lib/vendor-show-create";

const categoryLabels: Record<string, string> = {
  theatres: "Theatres",
  movies: "Movies",
  "eco-retreats": "Eco-retreats",
  resorts: "Resorts",
  water: "Water",
};

type PendingImage = { key: string; file: File; url: string };

type TicketDraft = {
  key: string;
  name: string;
  priceRupees: string;
  inventory: string;
};

type ShowtimeDraft = {
  key: string;
  startsAt: string;
  endsAt: string;
  tickets: TicketDraft[];
};

const MAX_SHOW_IMAGE_BYTES = 12 * 1024 * 1024;

function resourceId(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as { id?: string; data?: { id?: string } };
  return record.id ?? record.data?.id;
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
  };
}

function emptyShowtime(): ShowtimeDraft {
  return {
    key: draftKey("slot"),
    startsAt: "",
    endsAt: "",
    tickets: [emptyTicket()],
  };
}

export function VendorShowCreate() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [venues, setVenues] = useState<AdminVenue[]>([]);
  const [venuesReady, setVenuesReady] = useState(false);
  const [venueId, setVenueId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [showtimes, setShowtimes] = useState<ShowtimeDraft[]>([emptyShowtime()]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [formKey, setFormKey] = useState(0);

  const pickerOptions = venuePickerOptions(venues);
  const venuesAvailable = pickerOptions.length > 0;
  const showEmptyVenues = venuesReady && !venuesAvailable;

  const loadVenues = useCallback(async (token: string) => {
    const list = await getAdminVenues(token);
    setVenues(list);
    setVenuesReady(true);
    const options = venuePickerOptions(list);
    setVenueId((current) =>
      options.some((option) => option.value === current) ? current : options[0]?.value ?? "",
    );
    return list;
  }, []);

  useEffect(() => {
    setSession(readSession());
    const sync = () => setSession(readSession());
    window.addEventListener("storage", sync);
    window.addEventListener("bobal:session", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("bobal:session", sync);
    };
  }, []);

  useEffect(() => {
    if (!isShowCreateOnlyAdmin(session) || !session?.accessToken) return;
    void (async () => {
      try {
        await loadVenues(session.accessToken);
        setError("");
      } catch (reason) {
        setVenues([]);
        setVenuesReady(false);
        setVenueId("");
        setError(reason instanceof Error ? reason.message : "Unable to load venues.");
      }
    })();
  }, [session, loadVenues]);

  function resetForm() {
    setPendingImages((current) => {
      current.forEach((item) => URL.revokeObjectURL(item.url));
      return [];
    });
    setShowtimes([emptyShowtime()]);
    setVenueId(pickerOptions[0]?.value ?? "");
    setFormKey((current) => current + 1);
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

  async function createShow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.accessToken) return;
    setPending(true);
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const title = String(fields.title ?? "");
    const category = String(fields.category ?? "");
    const description = String(fields.description ?? "");

    try {
      const validation = vendorCreateValidationError({
        title,
        category,
        venueId,
        venuesAvailable: venuesReady && venuesAvailable,
        showtimes,
      });
      if (validation) throw new Error(validation);

      const tokenHeaders = { Authorization: `Bearer ${session.accessToken}` };
      const showPayload = buildVendorShowCreatePayload({
        title,
        category,
        venueId,
        description,
      });
      const savedShow = await apiRequest<{ id: string; title?: string }>("admin/shows", {
        method: "POST",
        headers: tokenHeaders,
        body: JSON.stringify(showPayload),
      });
      const showId = resourceId(savedShow);
      if (!showId) throw new Error("The show API did not return an ID.");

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
          const notice =
            apiMessage.toLowerCase().includes("large") || apiMessage.toLowerCase().includes("size")
              ? "This image is too large. Upload a lower-resolution image under 12MB."
              : `The image was not saved. ${apiMessage}`;
          window.alert(notice);
          throw new Error(`Show saved, but images were not stored: ${notice}`);
        }
      }

      const slotsToSave = showtimes.filter((slot) => slot.startsAt.trim());
      for (const slot of slotsToSave) {
        const savedSlot = await apiRequest<{ id: string }>("admin/showtimes", {
          method: "POST",
          headers: tokenHeaders,
          body: JSON.stringify(
            buildVendorShowtimePayload({
              showId,
              startsAt: slot.startsAt,
              endsAt: slot.endsAt,
            }),
          ),
        });
        const showtimeId = resourceId(savedSlot);
        if (!showtimeId) throw new Error("The showtime API did not return an ID.");

        for (const ticket of slot.tickets) {
          await apiRequest("admin/ticket-types", {
            method: "POST",
            headers: tokenHeaders,
            body: JSON.stringify(
              buildVendorTicketTypePayload({
                showtimeId,
                name: ticket.name,
                priceRupees: ticket.priceRupees,
                inventory: ticket.inventory,
              }),
            ),
          });
        }
      }

      try {
        await apiRequest(`admin/shows/${encodeURIComponent(showId)}`, {
          method: "PATCH",
          headers: tokenHeaders,
          body: JSON.stringify(buildVendorPublishBody()),
        });
      } catch (reason) {
        const apiMessage = reason instanceof Error ? reason.message : "Publish failed.";
        throw new Error(`Show saved, but publish was rejected: ${apiMessage}`);
      }

      const createdTitle = savedShow.title?.trim() || title.trim() || "Show";
      setMessage(`Created and published “${createdTitle}”.`);
      resetForm();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create show.");
    } finally {
      setPending(false);
    }
  }

  if (!session?.accessToken) {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">
          bobal<span>.</span>
        </Link>
        <section className="admin-auth-notice">
          <h1>Create a show</h1>
          <p>Sign in with a vendor account to create a show.</p>
          <Link className="primary-button" href="/signin">
            Sign in
          </Link>
        </section>
      </main>
    );
  }

  if (!isShowCreateOnlyAdmin(session)) {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">
          bobal<span>.</span>
        </Link>
        <section className="admin-auth-notice">
          <h1>Admin access required</h1>
          <p className="form-error" role="alert">
            This account cannot use the vendor create-show form.
          </p>
          <div className="admin-form-actions">
            <Link className="primary-button" href="/admin">
              Back to admin
            </Link>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                clearSession();
                setSession(null);
              }}
            >
              Sign out
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main id="main-content" className="admin-page">
      <header className="admin-header">
        <Link className="wordmark" href="/">
          bobal<span>.</span>
        </Link>
        <div>
          <span>Create a show</span>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              clearSession();
              setSession(null);
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="admin-content">
        <section className="admin-intro">
          <p className="eyebrow dark-eyebrow">VENDOR</p>
          <h1>Create a show</h1>
          <p>{VENDOR_CREATE_INTRO}</p>
        </section>

        {error && (
          <p className="form-error admin-banner" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="form-success admin-banner" role="status">
            {message}
          </p>
        )}

        <form className="admin-form" onSubmit={createShow} key={formKey}>
          <h2>Show details</h2>
          <label>
            Show name
            <input name="title" required />
          </label>
          <label>
            Category
            <select name="category" defaultValue="theatres">
              {catalogCategories.map((category) => (
                <option value={category} key={category}>
                  {categoryLabels[category]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Venue
            <select
              name="venueId"
              value={venueId}
              onChange={(event) => setVenueId(event.target.value)}
              required
              disabled={!venuesAvailable}
            >
              {!venuesAvailable && (
                <option value="">{venuesReady ? "No venues available" : "Loading venues…"}</option>
              )}
              {pickerOptions.map((option) => (
                <option value={option.value} key={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {showEmptyVenues && (
            <p className="admin-hint" role="status">
              {VENDOR_EMPTY_VENUES_COPY}
            </p>
          )}
          <label>
            Description (optional)
            <textarea name="description" rows={4} />
          </label>
          <label>
            Show images (optional)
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
            Upload one or more images up to 12MB. The first image is the one on the show card.
          </p>
          {pendingImages.length > 0 && (
            <div className="admin-fields-row" style={{ marginTop: 12 }}>
              {pendingImages.map((item, index) => (
                <div key={item.key}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt=""
                    style={{ width: "100%", height: 96, objectFit: "cover", borderRadius: 8 }}
                  />
                  <div className="admin-inline-actions">
                    {index === 0 ? <span className="admin-hint">Card image</span> : null}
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

          {showtimes.map((slot, slotIndex) => (
            <fieldset className="admin-slot" key={slot.key}>
              <legend>Showtime {slotIndex + 1}</legend>
              <div className="admin-fields-row">
                <label>
                  Starts at
                  <DateTimeField
                    ariaLabel={`Showtime ${slotIndex + 1} start`}
                    value={slot.startsAt}
                    onChange={(startsAt) => updateShowtime(slot.key, { startsAt })}
                    required={slotIndex === 0}
                  />
                </label>
                <label>
                  Ends at (optional)
                  <DateTimeField
                    ariaLabel={`Showtime ${slotIndex + 1} end`}
                    value={slot.endsAt}
                    onChange={(endsAt) => updateShowtime(slot.key, { endsAt })}
                  />
                </label>
              </div>
              {showtimes.length > 1 && (
                <div className="admin-inline-actions">
                  <button
                    type="button"
                    className="text-button"
                    disabled={pending}
                    onClick={() =>
                      setShowtimes((current) => {
                        const next = current.filter((item) => item.key !== slot.key);
                        return next.length ? next : [emptyShowtime()];
                      })
                    }
                  >
                    Remove showtime
                  </button>
                </div>
              )}

              {slot.tickets.map((ticket, ticketIndex) => (
                <div className="admin-ticket" key={ticket.key}>
                  <div className="admin-fields-row">
                    <label>
                      Ticket type
                      <input
                        value={ticket.name}
                        onChange={(event) =>
                          updateTicket(slot.key, ticket.key, { name: event.target.value })
                        }
                        required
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
                        required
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
                        required
                      />
                    </label>
                    <div className="admin-inline-actions">
                      {slot.tickets.length > 1 && (
                        <button
                          type="button"
                          className="text-button"
                          disabled={pending}
                          onClick={() =>
                            setShowtimes((current) =>
                              current.map((item) => {
                                if (item.key !== slot.key) return item;
                                const tickets = item.tickets.filter((row) => row.key !== ticket.key);
                                return { ...item, tickets: tickets.length ? tickets : [emptyTicket()] };
                              }),
                            )
                          }
                        >
                          Remove ticket
                        </button>
                      )}
                      {ticketIndex === slot.tickets.length - 1 && (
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
                    </div>
                  </div>
                </div>
              ))}
            </fieldset>
          ))}

          <p className="admin-hint">
            Creating a show publishes it. Publish requires at least one showtime and one ticket type
            with inventory greater than 0.
          </p>

          <div className="admin-form-actions">
            <button
              className="primary-button"
              type="submit"
              disabled={pending || !venuesReady || !venuesAvailable}
            >
              {pending ? "Creating…" : "Create show"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
