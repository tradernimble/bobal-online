"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, persistSession, type AuthSession } from "@/lib/api";

type CallbackStatus = "working" | "refused" | "failed";

const handoffExchanges = new Map<string, Promise<AuthSession>>();

function safeReturnPath(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

function passwordSignInHref(returnPath: string | null) {
  return returnPath ? `/signin?next=${encodeURIComponent(returnPath)}` : "/signin";
}

function redeemHandoff(handoff: string) {
  const existing = handoffExchanges.get(handoff);
  if (existing) return existing;
  const pending = apiRequest<AuthSession>("auth/social/session", {
    method: "POST",
    body: JSON.stringify({ handoff }),
  });
  handoffExchanges.set(handoff, pending);
  pending.catch(() => {
    handoffExchanges.delete(handoff);
  });
  return pending;
}

export default function SocialCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState<CallbackStatus>("working");
  const [returnPath, setReturnPath] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = safeReturnPath(params.get("next"));
    setReturnPath(next);

    if (params.get("error") === "social_sign_in_refused") {
      setStatus("refused");
      return;
    }

    const handoff = params.get("handoff");
    if (!handoff || params.get("error")) {
      setStatus("failed");
      return;
    }

    let active = true;
    redeemHandoff(handoff)
      .then((session) => {
        if (!active) return;
        if (!session?.accessToken) {
          setStatus("failed");
          return;
        }
        persistSession({
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          user: session.user,
        });
        router.push(next ?? "/");
        router.refresh();
      })
      .catch(() => {
        if (active) setStatus("failed");
      });

    return () => {
      active = false;
    };
  }, [router]);

  const signInHref = passwordSignInHref(returnPath);

  return (
    <main id="main-content" className="auth-page">
      <Link className="wordmark" href="/">bobal<span>.</span></Link>
      <section className="auth-card" aria-labelledby="auth-callback-title">
        <p className="eyebrow dark-eyebrow">CLICK . BOOK . DONE!</p>
        {status === "working" && (
          <>
            <h1 id="auth-callback-title">Signing you in</h1>
            <p className="auth-intro">Please wait…</p>
          </>
        )}
        {status === "refused" && (
          <>
            <h1 id="auth-callback-title">Use your password</h1>
            <p className="auth-intro" role="alert">This account cannot use social sign-in.</p>
            <p className="auth-switch">
              <Link href={signInHref}>Back to password sign-in</Link>
            </p>
          </>
        )}
        {status === "failed" && (
          <>
            <h1 id="auth-callback-title">Sign-in failed</h1>
            <p className="auth-intro" role="alert">Social sign-in could not be completed.</p>
            <p className="auth-switch">
              <Link href={signInHref}>Back to sign in</Link>
            </p>
          </>
        )}
      </section>
    </main>
  );
}
