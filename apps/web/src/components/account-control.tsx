"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { clearSession, readSession, type AuthSession } from "@/lib/api";
import { SignOutConfirm } from "@/components/sign-out-confirm";

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="8" r="3.25" />
      <path d="M5.2 19.2c1.35-3.15 3.7-4.7 6.8-4.7s5.45 1.55 6.8 4.7" strokeLinecap="round" />
    </svg>
  );
}

function accountDisplayName(session: AuthSession) {
  return session.user?.name?.trim() || session.user?.email?.trim() || "Account";
}

export function AccountControl() {
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [open, setOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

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
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!session) {
    return (
      <Link
        className="inline-flex h-14 w-[145px] shrink-0 items-center justify-center rounded-bobal bg-bobal-orange font-poppins text-[20px] font-medium text-white hover:bg-[#e4570c]"
        href="/signin"
      >
        Sign in
      </Link>
    );
  }

  const role = session.user?.role;
  const accountHref =
    role === "super_admin" ? "/super-admin/venues" : role === "admin" ? "/admin" : null;
  const displayName = accountDisplayName(session);
  const itemClass =
    "block w-full rounded-bobal px-3 py-2 text-left font-poppins text-sm font-medium text-bobal-ink hover:bg-bobal-cream";

  function finishSignOut() {
    clearSession();
    setSession(null);
    setOpen(false);
    setConfirmSignOut(false);
    window.location.assign("/");
  }

  return (
    <div className="relative shrink-0 text-inherit" ref={rootRef}>
      <button
        type="button"
        className="inline-flex size-11 items-center justify-center rounded-full border border-current/40 bg-transparent text-inherit"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <PersonIcon />
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-30 min-w-[220px] rounded-bobal border border-[#dde3e4] bg-white p-2 text-bobal-ink shadow-lg"
        >
          <p className="m-0 px-3 py-2 font-poppins text-sm font-semibold text-bobal-ink">{displayName}</p>
          <Link className={itemClass} role="menuitem" href="/account" onClick={() => setOpen(false)}>
            Profile
          </Link>
          {accountHref ? (
            <Link className={itemClass} role="menuitem" href={accountHref} onClick={() => setOpen(false)}>
              {role === "super_admin" ? "Super admin" : "Admin"}
            </Link>
          ) : null}
          <button
            type="button"
            className={itemClass}
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setConfirmSignOut(true);
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}
      <SignOutConfirm
        open={confirmSignOut}
        onNo={() => setConfirmSignOut(false)}
        onYes={finishSignOut}
      />
    </div>
  );
}
