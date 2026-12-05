"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, persistSession, type AuthSession } from "@/lib/api";

interface AuthFormProps {
  mode: "signin" | "signup";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const registering = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await apiRequest<
        AuthSession | { access_token?: string; accessToken?: string; refreshToken?: string; user?: AuthSession["user"]; data?: AuthSession }
      >(`auth/${registering ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(fields),
      });
      const normalized = "data" in result && result.data ? result.data : result;
      const token =
        "accessToken" in normalized
          ? normalized.accessToken
          : "access_token" in normalized
            ? normalized.access_token
            : undefined;
      if (!token) throw new Error("The auth service did not return an access token.");
      persistSession({
        accessToken: token,
        refreshToken: normalized.refreshToken,
        user: normalized.user,
      });
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(next?.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to complete sign in.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="main-content" className="auth-page">
      <Link className="wordmark" href="/">bobal<span>.</span></Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow dark-eyebrow">CLICK . BOOK . DONE!</p>
        <h1 id="auth-title">{registering ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-intro">
          {registering
            ? "Save your details and keep your bookings together."
            : "Sign in to continue to your Bobal account."}
        </p>
        <form className="stacked-form" onSubmit={submit}>
          {registering && (
            <label>
              Full name
              <input name="name" autoComplete="name" required />
            </label>
          )}
          {registering && (
            <label>
              Mobile number
              <input name="mobile" type="tel" autoComplete="tel" required />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={registering ? "new-password" : "current-password"}
              minLength={8}
              required
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button form-submit" type="submit" disabled={pending}>
            {pending ? "Please wait…" : registering ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {registering ? "Already have an account?" : "New to Bobal?"}{" "}
          <Link href={registering ? "/signin" : "/signup"}>
            {registering ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </main>
  );
}
