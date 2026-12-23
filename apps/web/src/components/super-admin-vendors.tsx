"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  clearSession,
  createSuperAdminVendor,
  getSuperAdminVendors,
  isSuperAdminSession,
  readSession,
  type AuthSession,
  type SuperAdminVendor,
} from "@/lib/api";
import {
  SUPER_ADMIN_NAV,
  buildCreateVendorPayload,
  buildVendorShareText,
  formatVendorCreatedAt,
  shareFromCreateResponse,
  superAdminVendorsGate,
  toVendorListRow,
  type SuperAdminVendorShare,
} from "@/lib/super-admin-vendors";

function SuperAdminNav({ current }: { current: string }) {
  return (
    <nav className="admin-tabs" aria-label="Super admin">
      {SUPER_ADMIN_NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`admin-tab${item.href === current ? " is-active" : ""}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  throw new Error("Clipboard is not available in this browser.");
}

export function SuperAdminVendors() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [vendors, setVendors] = useState<SuperAdminVendor[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [share, setShare] = useState<SuperAdminVendorShare | null>(null);

  const loadVendors = useCallback(async (token: string) => {
    const list = await getSuperAdminVendors(token);
    setVendors(list.map((item) => toVendorListRow(item)));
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
        await loadVendors(token);
        setError("");
      } catch (reason) {
        setVendors([]);
        setError(reason instanceof Error ? reason.message : "Unable to load vendors.");
      }
    })();
  }, [session, loadVendors]);

  async function createVendor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.accessToken) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const payload = buildCreateVendorPayload({ name, email, mobile });
      if (!payload.name) throw new Error("Vendor name is required.");
      if (!payload.email) throw new Error("Vendor email is required.");
      if (!payload.mobile) throw new Error("Vendor mobile is required.");

      const created = await createSuperAdminVendor(session.accessToken, payload);
      if (!created.credentials?.password) {
        throw new Error("Vendor was created, but the one-time password was not returned.");
      }
      setShare(shareFromCreateResponse(created, window.location.origin));
      setName("");
      setEmail("");
      setMobile("");
      setMessage("Vendor created. Copy the credentials now. The password is shown once and is not stored.");
      await loadVendors(session.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create vendor.");
    } finally {
      setPending(false);
    }
  }

  async function copyShare(label: string, value: string) {
    try {
      await copyText(value);
      setMessage(`${label} copied.`);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to copy.");
    }
  }

  const gate = superAdminVendorsGate(sessionReady, session);

  if (gate.kind === "checking") {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>{gate.heading}</h1>
          <p>{gate.body}</p>
        </section>
      </main>
    );
  }

  if (gate.kind === "signed-out") {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>{gate.heading}</h1>
          <p>{gate.body}</p>
          <Link className="primary-button" href="/signin">Sign in</Link>
        </section>
      </main>
    );
  }

  if (gate.kind === "forbidden") {
    return (
      <main id="main-content" className="admin-page">
        <Link className="wordmark" href="/">bobal<span>.</span></Link>
        <section className="admin-auth-notice">
          <h1>{gate.heading}</h1>
          <p className="form-error" role="alert">
            This account is signed in but is not a super admin
            {gate.role ? ` (role: ${gate.role})` : ""}. Sign in with a super admin
            account to manage vendors.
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
          <span>Vendors</span>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              clearSession();
              setSession(null);
              setShare(null);
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="admin-content">
        <SuperAdminNav current="/super-admin/vendors" />

        <section className="admin-intro">
          <p className="eyebrow dark-eyebrow">SUPER ADMIN</p>
          <h1>Vendors</h1>
          <p>
            Create a catalog operator and share the generated sign-in credentials.
            The password is shown once and is not stored.
          </p>
        </section>

        {error && <p className="form-error admin-banner" role="alert">{error}</p>}
        {message && <p className="form-success admin-banner" role="status">{message}</p>}

        {share && (
          <section className="admin-form" aria-labelledby="vendor-share-title">
            <h2 id="vendor-share-title">Share vendor credentials</h2>
            <p className="admin-hint">
              This password is shown once and is not stored. Copy it now. Reloading or leaving this
              page loses the password.
            </p>
            <p>
              Sign-in URL
              <br />
              <span className="admin-mono">{share.signInUrl}</span>
            </p>
            <p>
              Email
              <br />
              <span className="admin-mono">{share.email}</span>
            </p>
            <p>
              Mobile
              <br />
              <span className="admin-mono">{share.mobile || "—"}</span>
            </p>
            <p>
              Password
              <br />
              <span className="admin-mono">{share.password}</span>
            </p>
            <div className="admin-form-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => void copyShare("Email", share.email)}
              >
                Copy email
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={() => void copyShare("Password", share.password)}
              >
                Copy password
              </button>
              <button
                className="primary-button"
                type="button"
                onClick={() =>
                  void copyShare(
                    "Credentials",
                    buildVendorShareText({
                      origin: window.location.origin,
                      email: share.email,
                      mobile: share.mobile,
                      password: share.password,
                    }),
                  )
                }
              >
                Copy all
              </button>
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setShare(null);
                  setMessage("");
                }}
              >
                Done
              </button>
            </div>
          </section>
        )}

        <div className="admin-layout">
          <form className="admin-form" onSubmit={createVendor}>
            <h2>Create a vendor</h2>
            <label>
              Name
              <input
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                required
              />
            </label>
            <label>
              Email
              <input
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </label>
            <label>
              Mobile
              <input
                name="mobile"
                type="tel"
                value={mobile}
                onChange={(event) => setMobile(event.target.value)}
                autoComplete="tel"
                pattern="^\+?[0-9]{10,15}$"
                required
              />
            </label>
            <div className="admin-form-actions">
              <button className="primary-button" type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create vendor"}
              </button>
            </div>
          </form>

          <section className="admin-list">
            <h2>Vendors</h2>
            {vendors.length ? (
              vendors.map((vendor) => {
                const row = toVendorListRow(vendor);
                return (
                  <article className="admin-show" key={row.id}>
                    <div>
                      <h3>{row.name}</h3>
                      <p>
                        {row.email}
                        {row.mobile ? ` · ${row.mobile}` : ""}
                      </p>
                      <p>Created {formatVendorCreatedAt(row.createdAt)}</p>
                    </div>
                  </article>
                );
              })
            ) : (
              <p className="empty-admin">No vendors yet. Create the first vendor with the form.</p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
