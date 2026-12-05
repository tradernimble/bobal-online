"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { catalogCategories } from "@bobal/shared";
import {
  apiRequest,
  clearSession,
  getCatalogCities,
  readSession,
  type AuthSession,
  type CatalogShow,
  showTitle,
} from "@/lib/api";

const categoryLabels: Record<string, string> = {
  theatres: "Theatres",
  movies: "Movies",
  "eco-retreats": "Eco-retreats",
  resorts: "Resorts",
  water: "Water",
};

interface AdminCatalogResponse {
  shows?: CatalogShow[];
  items?: CatalogShow[];
  data?: CatalogShow[];
}

function resourceId(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as { id?: string; data?: { id?: string } };
  return record.id ?? record.data?.id;
}

function localDateTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function AdminCatalog() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [shows, setShows] = useState<CatalogShow[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState<CatalogShow | null>(null);
  const [cities, setCities] = useState<Array<{ id?: string; name: string; slug: string }>>([]);
  const [selectedCityId, setSelectedCityId] = useState("");
  const editCity = typeof editing?.venue?.city === "object"
    ? editing.venue.city
    : undefined;
  const initialCityId = editCity
    ? editCity.id ?? cities.find((item) => item.slug === editCity.slug)?.id
    : undefined;

  useEffect(() => {
    setSession(readSession());
    void getCatalogCities().then(setCities);
  }, []);

  useEffect(() => {
    setSelectedCityId(
      initialCityId ?? cities[0]?.id ?? "",
    );
  }, [initialCityId, cities]);

  async function loadShows(token: string) {
    try {
      const result = await apiRequest<CatalogShow[] | AdminCatalogResponse>("admin/shows", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setShows(Array.isArray(result) ? result : result.shows ?? result.items ?? result.data ?? []);
      setError("");
    } catch (reason) {
      try {
        const published = await apiRequest<CatalogShow[]>("catalog/shows");
        setShows(published);
        setError("");
      } catch {
        setError(reason instanceof Error ? reason.message : "Unable to load catalog.");
      }
    }
  }

  useEffect(() => {
    if (session?.accessToken) void loadShows(session.accessToken);
  }, [session]);

  async function saveShow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.accessToken) return;
    setPending(true);
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const ticketPrice = Number(fields.ticketPrice);
    const inventory = Number(fields.inventory);
    const showtimeStartsAt = String(fields.startsAt);
    const city = cities.find((item) => item.id === fields.cityId);
    try {
      if (!city?.id) throw new Error("No catalog city is available. Run the catalog seed first.");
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
          }),
        },
      );
      const venueId = resourceId(venue) ?? existingVenueId;
      if (!venueId) throw new Error("The venue API did not return an ID.");
      const showPayload = {
        title: fields.title,
        category: fields.category,
        description: fields.description,
        mediaUrl: fields.imageUrl || undefined,
        venueId,
      };
      const savedShow = await apiRequest<{ id: string }>(
        editing ? `admin/shows/${encodeURIComponent(editing.id)}` : "admin/shows",
        {
          method: editing ? "PATCH" : "POST",
          headers: tokenHeaders,
          body: JSON.stringify(showPayload),
        },
      );
      const showId = resourceId(savedShow) ?? editing?.id;
      if (!showId) throw new Error("The show API did not return an ID.");

      const currentSlot = editing?.showtimes?.[0];
      let showtimeId = currentSlot?.id;
      if (showtimeStartsAt) {
        const showtimePayload = {
          showId,
          startsAt: new Date(showtimeStartsAt).toISOString(),
        };
        const savedSlot = await apiRequest<{ id: string }>(
          showtimeId ? `admin/showtimes/${encodeURIComponent(showtimeId)}` : "admin/showtimes",
          {
            method: showtimeId ? "PATCH" : "POST",
            headers: tokenHeaders,
            body: JSON.stringify(showtimePayload),
          },
        );
        showtimeId = resourceId(savedSlot) ?? showtimeId;
      }
      if (showtimeId) {
        const currentTicket = currentSlot?.ticketTypes?.[0] ?? currentSlot?.tickets?.[0];
        const ticketPayload = {
          showtimeId,
          name: fields.ticketName,
          pricePaise: Math.round(ticketPrice * 100),
          inventory,
          remaining: inventory,
        };
        await apiRequest(
          currentTicket?.id
            ? `admin/ticket-types/${encodeURIComponent(currentTicket.id)}`
            : "admin/ticket-types",
          {
            method: currentTicket?.id ? "PATCH" : "POST",
            headers: tokenHeaders,
            body: JSON.stringify(ticketPayload),
          },
        );
      }

      const publishImmediately = fields.publishImmediately === "on";
      if (publishImmediately) {
        await apiRequest(`admin/shows/${encodeURIComponent(showId)}`, {
          method: "PATCH",
          headers: tokenHeaders,
          body: JSON.stringify({ published: true }),
        });
      }
      setMessage(editing ? "Show and ticket inventory updated." : "Show and ticket inventory created.");
      setEditing(null);
      form.reset();
      await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save show.");
    } finally {
      setPending(false);
    }
  }

  async function publish(show: CatalogShow, published: boolean) {
    if (!session?.accessToken) return;
    setError("");
    try {
      await apiRequest(`admin/shows/${encodeURIComponent(show.id)}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${session.accessToken}` },
        body: JSON.stringify({ published: !published }),
      });
      setMessage(published ? "Show unpublished." : "Show published.");
      await loadShows(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update publication status.");
    }
  }

  if (!session?.accessToken) {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>Admin catalog</h1>
          <p>Sign in with an admin account to create and publish shows.</p>
          <Link className="primary-button" href="/signin">Sign in</Link>
        </section>
      </main>
    );
  }

  return (
    <main id="main-content" className="admin-page">
      <header className="admin-header">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <div><span>Catalog administration</span><button type="button" className="text-button" onClick={() => { clearSession(); setSession(null); }}>Sign out</button></div>
      </header>
      <div className="admin-content">
        <section className="admin-intro">
          <p className="eyebrow dark-eyebrow">ADMIN</p>
          <h1>Manage experiences</h1>
          <p>Create shows, configure ticket inventory, and publish listings for customers.</p>
        </section>
        <div className="admin-layout">
          <form className="admin-form" onSubmit={saveShow} key={editing?.id ?? "new"}>
            <h2>{editing ? "Edit show" : "Create a show"}</h2>
            <label>Show name<input name="title" defaultValue={editing ? showTitle(editing) : ""} required /></label>
            <label>Category
              <select name="category" defaultValue={editing?.category ?? "theatres"}>
                {catalogCategories.map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}
              </select>
            </label>
            <label>City
              <select name="cityId" value={selectedCityId} onChange={(event) => setSelectedCityId(event.target.value)} required>
                {cities.map((city) => <option value={city.id} key={city.id ?? city.slug}>{city.name}</option>)}
              </select>
            </label>
            <label>Venue<input name="venueName" defaultValue={editing?.venueName ?? editing?.venue?.name ?? ""} required /></label>
            <label>Venue address<input name="address" defaultValue={editing?.venue?.address ?? ""} /></label>
            <label>Description<textarea name="description" rows={4} defaultValue={editing?.description ?? ""} required /></label>
            <label>Image URL<input name="imageUrl" defaultValue={editing?.imageUrl ?? ""} type="url" /></label>
            <div className="admin-fields-row">
              <label>Showtime<input name="startsAt" type="datetime-local" defaultValue={localDateTime(editing?.showtimes?.[0]?.startsAt ?? editing?.showtimes?.[0]?.dateTime)} /></label>
              <label>Ticket type<input name="ticketName" defaultValue={editing?.showtimes?.[0]?.ticketTypes?.[0]?.name ?? editing?.showtimes?.[0]?.tickets?.[0]?.name ?? "General"} required /></label>
            </div>
            <div className="admin-fields-row">
              <label>Ticket price (₹)<input name="ticketPrice" type="number" min="0" step="1" defaultValue={(() => {
                const ticket = editing?.showtimes?.[0]?.ticketTypes?.[0] ?? editing?.showtimes?.[0]?.tickets?.[0];
                const pricePaise = ticket?.pricePaise;
                return pricePaise === undefined ? "100" : String(Number(pricePaise) / 100);
              })()} required /></label>
              <label>Inventory<input name="inventory" type="number" min="0" step="1" defaultValue={String(editing?.showtimes?.[0]?.ticketTypes?.[0]?.inventory ?? editing?.showtimes?.[0]?.tickets?.[0]?.inventory ?? 50)} required /></label>
            </div>
            <label className="checkbox-field"><input name="publishImmediately" type="checkbox" defaultChecked={editing?.published ?? editing?.isPublished ?? false} /> Publish this show</label>
            {error && <p className="form-error" role="alert">{error}</p>}
            {message && <p className="form-success" role="status">{message}</p>}
            <div className="admin-form-actions">
              <button className="primary-button" type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Save changes" : "Create show"}</button>
              {editing && <button className="secondary-button" type="button" onClick={() => setEditing(null)}>Cancel</button>}
            </div>
          </form>

          <section className="admin-list">
            <h2>Shows</h2>
            {shows.length ? shows.map((show) => {
              const published = Boolean((show as CatalogShow & { published?: boolean; isPublished?: boolean }).published ?? (show as CatalogShow & { isPublished?: boolean }).isPublished);
              return (
                <article className="admin-show" key={show.id}>
                  <div>
                    <h3>{showTitle(show)}</h3>
                    <p>{show.venue?.name ?? show.venueName ?? show.city ?? "Venue not specified"}</p>
                    <span className={`status-pill ${published ? "is-published" : ""}`}>{published ? "Published" : "Draft"}</span>
                  </div>
                  <div className="admin-show-actions">
                    <button className="text-button" type="button" onClick={() => setEditing(show)}>Edit</button>
                    <button className="text-button" type="button" onClick={() => void publish(show, published)}>{published ? "Unpublish" : "Publish"}</button>
                  </div>
                </article>
              );
            }) : <p className="empty-admin">No shows found. Admin access or catalog API may be unavailable.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}
