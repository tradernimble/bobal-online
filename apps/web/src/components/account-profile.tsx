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

export function AccountProfile() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [savedMobile, setSavedMobile] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const session = readSession();
    if (!session?.accessToken) {
      router.replace("/signin?next=/account");
      setBlocked(true);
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
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (blocked || !profile) {
    return <p className="text-[#67756d]">Loading your profile…</p>;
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
    if (nextEmail !== profile.email) body.email = nextEmail;
    if (nextMobile !== (savedMobile ?? "")) {
      if (!nextMobile) {
        setError("Enter a mobile number, or leave the current one unchanged.");
        return;
      }
      body.mobile = nextMobile;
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
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Mobile
            <input
              name="mobile"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="Not added"
              value={mobile}
              onChange={(event) => setMobile(event.target.value)}
            />
          </label>
          {!savedMobile ? <p className="m-0 mt-2 text-sm text-[#67756d]">Mobile is not added.</p> : null}
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {notice ? <p className="m-0 mt-3 text-sm font-semibold text-bobal-teal">{notice}</p> : null}
          <button className="primary-button form-submit mt-4" type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </form>
      </section>
    </>
  );
}
