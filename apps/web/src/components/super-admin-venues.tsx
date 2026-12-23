"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  clearSession,
  createSuperAdminVenue,
  getSuperAdminCities,
  getSuperAdminVenues,
  isSuperAdminSession,
  patchSuperAdminVenue,
  readSession,
  type AdminCity,
  type AuthSession,
  type SuperAdminVenue,
} from "@/lib/api";
import { SUPER_ADMIN_NAV } from "@/lib/super-admin-vendors";

function cityLabel(venue: SuperAdminVenue, cities: AdminCity[]) {
  if (venue.city?.name) return venue.city.name;
  return cities.find((city) => city.id === venue.cityId)?.name ?? "City not specified";
}

export function SuperAdminVenues() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [venues, setVenues] = useState<SuperAdminVenue[]>([]);
  const [cities, setCities] = useState<AdminCity[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState<SuperAdminVenue | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [cityId, setCityId] = useState("");
  const [active, setActive] = useState(true);

  const pickerCities = useMemo(() => {
    const activeCities = cities.filter((city) => city.active !== false);
    if (cityId && !activeCities.some((city) => city.id === cityId)) {
      const current = cities.find((city) => city.id === cityId);
      if (current) return [current, ...activeCities];
    }
    return activeCities.length ? activeCities : cities;
  }, [cities, cityId]);

  const loadMasterData = useCallback(async (token: string) => {
    const [venueList, cityList] = await Promise.all([
      getSuperAdminVenues(token),
      getSuperAdminCities(token),
    ]);
    setVenues(venueList);
    setCities(cityList);
    return cityList;
  }, []);

  useEffect(() => {
    setSession(readSession());
    setSessionReady(true);
    const sync = () => setSession(readSession());
    window.addEventListener("storage", sync);
    window.addEventListener("bobal:session", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("bobal:session", sync);
    };
  }, []);

  useEffect(() => {
    if (!isSuperAdminSession(session) || !session?.accessToken) return;
    const token = session.accessToken;
    void (async () => {
      try {
        const cityList = await loadMasterData(token);
        setCityId((current) => current || cityList.find((city) => city.active !== false)?.id || cityList[0]?.id || "");
        setError("");
      } catch (reason) {
        setVenues([]);
        setCities([]);
        setError(reason instanceof Error ? reason.message : "Unable to load venue master data.");
      }
    })();
  }, [session, loadMasterData]);

  function resetForm(cityList = cities) {
    setEditing(null);
    setName("");
    setAddress("");
    setActive(true);
    setCityId(cityList.find((city) => city.active !== false)?.id || cityList[0]?.id || "");
  }

  function beginEdit(venue: SuperAdminVenue) {
    setEditing(venue);
    setName(venue.name);
    setAddress(venue.address ?? "");
    setCityId(venue.cityId);
    setActive(venue.active !== false);
    setError("");
    setMessage("");
  }

  async function saveVenue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.accessToken) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const trimmedName = name.trim();
      if (!trimmedName) throw new Error("Venue name is required.");
      if (!cities.length) throw new Error("A city is required. Ask an admin to add a city before creating venues.");
      if (!cityId) throw new Error("Select a city.");

      const payload = {
        name: trimmedName,
        cityId,
        address: address.trim() ? address.trim() : null,
        active,
      };

      if (editing?.id) {
        await patchSuperAdminVenue(session.accessToken, editing.id, payload);
        setMessage("Venue updated.");
      } else {
        await createSuperAdminVenue(session.accessToken, payload);
        setMessage("Venue created.");
      }
      resetForm();
      await loadMasterData(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save venue.");
    } finally {
      setPending(false);
    }
  }

  async function setVenueActive(venue: SuperAdminVenue, nextActive: boolean) {
    if (!session?.accessToken) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      await patchSuperAdminVenue(session.accessToken, venue.id, { active: nextActive });
      setMessage(nextActive ? "Venue reactivated." : "Venue deactivated.");
      if (editing?.id === venue.id) setActive(nextActive);
      await loadMasterData(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update venue status.");
    } finally {
      setPending(false);
    }
  }

  if (!sessionReady) {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>Venue master</h1>
          <p>Checking your session…</p>
        </section>
      </main>
    );
  }

  if (!session?.accessToken) {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>Venue master</h1>
          <p>Sign in with a super admin account to manage venue master data.</p>
          <Link className="primary-button" href="/signin">Sign in</Link>
        </section>
      </main>
    );
  }

  if (!isSuperAdminSession(session)) {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>Super admin access required</h1>
          <p className="form-error" role="alert">
            This account is signed in but is not a super admin
            {session.user?.role ? ` (role: ${session.user.role})` : ""}. Sign in with a super admin
            account to manage venue master data.
          </p>
          <div className="admin-form-actions">
            <Link className="primary-button" href="/signin">
              Sign in as super admin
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
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <div>
          <span>Venue master</span>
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
        <nav className="admin-tabs" aria-label="Super admin">
          {SUPER_ADMIN_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`admin-tab${item.href === "/super-admin/venues" ? " is-active" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <section className="admin-intro">
          <p className="eyebrow dark-eyebrow">SUPER ADMIN</p>
          <h1>Venue master data</h1>
          <p>Add venues, edit name, city, and address, and deactivate or reactivate a venue. Venues are never deleted.</p>
        </section>

        {error && <p className="form-error admin-banner" role="alert">{error}</p>}
        {message && <p className="form-success admin-banner" role="status">{message}</p>}

        <div className="admin-layout">
          <form className="admin-form" onSubmit={saveVenue}>
            <h2>{editing ? "Edit venue" : "Add a venue"}</h2>
            <label>
              Name
              <input
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
            <label>
              City
              <select
                name="cityId"
                value={cityId}
                onChange={(event) => setCityId(event.target.value)}
                required
                disabled={!cities.length}
              >
                {!cities.length && <option value="">No cities available</option>}
                {pickerCities.map((city) => (
                  <option value={city.id} key={city.id}>
                    {city.name}
                    {city.active === false ? " (inactive)" : ""}
                  </option>
                ))}
              </select>
            </label>
            {!cities.length && (
              <p className="admin-hint">A city is required before a venue can be created.</p>
            )}
            <label>
              Address (optional)
              <input
                name="address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </label>
            <label className="checkbox-field">
              <input
                name="active"
                type="checkbox"
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
              />
              <span>Active</span>
            </label>
            <div className="admin-form-actions">
              <button className="primary-button" type="submit" disabled={pending || !cities.length}>
                {pending ? "Saving…" : editing ? "Save venue" : "Create venue"}
              </button>
              {editing && (
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    resetForm();
                    setError("");
                    setMessage("");
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="admin-list">
            <h2>Venues</h2>
            {venues.length ? (
              venues.map((venue) => {
                const venueActive = venue.active !== false;
                return (
                  <article className="admin-show" key={venue.id}>
                    <div>
                      <h3>{venue.name}</h3>
                      <p>
                        {cityLabel(venue, cities)}
                        {venue.address ? ` · ${venue.address}` : ""}
                      </p>
                      <span className={`status-pill ${venueActive ? "is-published" : "is-inactive"}`}>
                        {venueActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="admin-show-actions">
                      <button className="text-button" type="button" onClick={() => beginEdit(venue)}>
                        Edit
                      </button>
                      <button
                        className="text-button"
                        type="button"
                        disabled={pending}
                        onClick={() => void setVenueActive(venue, !venueActive)}
                      >
                        {venueActive ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <p className="empty-admin">No venues yet. Add the first venue with the form.</p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
