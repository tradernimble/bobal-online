"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getMyProfile,
  persistProfileUpdate,
  readSession,
  updateMyProfile,
  type ApiError,
  type ProfileUser,
} from "@/lib/api";
import { profileMobileError } from "@/lib/profile-mobile";

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20h4.2L19.4 8.8a1.8 1.8 0 0 0 0-2.5L17.7 4.6a1.8 1.8 0 0 0-2.5 0L4 15.8V20z" strokeLinejoin="round" />
      <path d="M13.8 6.1 17.9 10.2" strokeLinecap="round" />
    </svg>
  );
}

export function AccountProfile() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [savedMobile, setSavedMobile] = useState<string | null>(null);
  const [editingEmail, setEditingEmail] = useState(false);
  const [editingMobile, setEditingMobile] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const session = readSession();
    if (!session?.accessToken) {
      setBlocked(true);
      router.replace("/signin?next=/account");
      return;
    }
    const token = session.accessToken;
    let cancelled = false;
    getMyProfile(token)
      .then((result) => {
        if (cancelled) return;
        setProfile(result.user);
        setEmail(result.user.email ?? "");
        setMobile(result.user.mobile ?? "");
        setSavedMobile(result.user.mobile);
        persistProfileUpdate(result.user);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        if ((reason as ApiError).status === 401) {
          setBlocked(true);
          router.replace("/signin?next=/account");
          return;
        }
        const fallback = session.user;
        if (fallback?.name && fallback.email) {
          const local: ProfileUser = {
            id: fallback.id ?? "",
            name: fallback.name,
            email: fallback.email,
            mobile: fallback.mobile ?? null,
            role: fallback.role,
          };
          setProfile(local);
          setEmail(local.email);
          setMobile(local.mobile ?? "");
          setSavedMobile(local.mobile);
        }
        setError(reason instanceof Error ? reason.message : "Unable to load your profile.");
      });

    const hideIfSignedOut = () => {
      if (!readSession()?.accessToken) {
        setProfile(null);
        setBlocked(true);
        router.replace("/");
      }
    };
    window.addEventListener("storage", hideIfSignedOut);
    window.addEventListener("bobal:session", hideIfSignedOut);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", hideIfSignedOut);
      window.removeEventListener("bobal:session", hideIfSignedOut);
    };
  }, [router]);

  if (blocked || !profile) {
    return blocked ? null : <p className="text-[#67756d]">Loading your profile…</p>;
  }

  const editing = editingEmail || editingMobile;

  function cancelEdit() {
    if (!profile) return;
    setEmail(profile.email ?? "");
    setMobile(savedMobile ?? "");
    setEditingEmail(false);
    setEditingMobile(false);
    setError("");
    setNotice("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const session = readSession();
    if (!session?.accessToken || !profile) {
      router.replace("/signin?next=/account");
      return;
    }

    const nextEmail = email.trim();
    const nextMobile = mobile.trim();
    const body: { email?: string; mobile?: string } = {};
    if (editingEmail && nextEmail !== profile.email) body.email = nextEmail;
    if (editingMobile && nextMobile !== (savedMobile ?? "")) {
      const mobileError = profileMobileError(nextMobile);
      if (mobileError) {
        setError(mobileError);
        return;
      }
      body.mobile = nextMobile;
    } else if (editingMobile && nextMobile) {
      const mobileError = profileMobileError(nextMobile);
      if (mobileError) {
        setError(mobileError);
        return;
      }
    }
    if (!body.email && !body.mobile) {
      setNotice("No changes to save.");
      return;
    }

    setPending(true);
    try {
      const result = await updateMyProfile(session.accessToken, body);
      setProfile(result.user);
      setEmail(result.user.email);
      setMobile(result.user.mobile ?? "");
      setSavedMobile(result.user.mobile);
      setEditingEmail(false);
      setEditingMobile(false);
      if (result.accessToken) {
        persistProfileUpdate(result.user, result.accessToken);
      } else {
        persistProfileUpdate(result.user);
      }
      setNotice("Saved.");
    } catch (reason) {
      const status = (reason as ApiError).status;
      if (status === 401) {
        router.replace("/signin?next=/account");
        return;
      }
      if (status === 409) {
        setError("Email or mobile already registered");
      } else {
        setError(reason instanceof Error ? reason.message : "Unable to save your profile.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <section aria-labelledby="profile-heading">
        <h1 id="profile-heading" className="m-0 font-poppins text-[clamp(36px,4vw,42px)] font-bold tracking-tight text-bobal-teal">
          Profile
        </h1>
        <p className="mb-7 mt-2.5 text-[#707070]">Username stays as it is. Email and mobile can be updated.</p>
        <form className="stacked-form max-w-xl" onSubmit={save}>
          <div className="mt-4">
            <p className="m-0 text-xs font-bold text-[#40534b]">Username</p>
            <p className="m-0 mt-1.5 font-poppins text-base font-semibold text-bobal-ink">{profile.name}</p>
          </div>
          <div className="mt-4">
            <div className="flex items-center justify-between gap-3">
              <label className="m-0" htmlFor="profile-email">
                Email
              </label>
              <button
                type="button"
                className="inline-flex size-8 items-center justify-center rounded-full text-bobal-teal hover:bg-bobal-cream"
                aria-label="Edit email"
                onClick={() => {
                  setEditingEmail(true);
                  setError("");
                  setNotice("");
                }}
              >
                <PencilIcon />
              </button>
            </div>
            <input
              id="profile-email"
              name="email"
              type="email"
              autoComplete="email"
              required={editingEmail}
              readOnly={!editingEmail}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="mt-4">
            <div className="flex items-center justify-between gap-3">
              <label className="m-0" htmlFor="profile-mobile">
                Mobile
              </label>
              <button
                type="button"
                className="inline-flex size-8 items-center justify-center rounded-full text-bobal-teal hover:bg-bobal-cream"
                aria-label="Edit mobile"
                onClick={() => {
                  setEditingMobile(true);
                  setError("");
                  setNotice("");
                }}
              >
                <PencilIcon />
              </button>
            </div>
            <input
              id="profile-mobile"
              name="mobile"
              type="tel"
              autoComplete="tel"
              inputMode="numeric"
              placeholder="Not added"
              readOnly={!editingMobile}
              value={mobile}
              onChange={(event) => {
                const next = event.target.value;
                setMobile(next);
                if (editingMobile && next.trim()) {
                  setError(profileMobileError(next) ?? "");
                } else {
                  setError("");
                }
              }}
            />
          </div>
          {!savedMobile ? <p className="m-0 mt-2 text-sm text-[#67756d]">Mobile is not added.</p> : null}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {notice ? <p className="m-0 mt-3 text-sm font-semibold text-bobal-teal">{notice}</p> : null}
          {editing ? (
            <div className="mt-4 flex gap-3">
              <button className="primary-button form-submit" type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save"}
              </button>
              <button
                className="rounded-bobal border border-[#dde3e4] bg-white px-4 py-2 font-poppins text-sm font-medium text-bobal-ink"
                type="button"
                onClick={cancelEdit}
              >
                Cancel
              </button>
            </div>
          ) : null}
        </form>
      </section>
    </>
  );
}
