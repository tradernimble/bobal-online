"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, readSession, type AuthSession } from "@/lib/api";

export function AccountControl() {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);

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

  if (!session) return <Link className="signin" href="/signin">Sign in</Link>;

  return (
    <div className="account-control">
      <span>{session.user?.name ?? "Your account"}</span>
      <button type="button" onClick={() => { clearSession(); setSession(null); router.refresh(); }}>
        Sign out
      </button>
    </div>
  );
}
