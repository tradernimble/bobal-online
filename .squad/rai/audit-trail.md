# RAI Audit Trail

> Append-only evidence log. Entries are redacted — never contains raw secrets or harmful content.

<!-- Rai appends findings below -->

## 2026-12-19T07:30:00+05:30 — Pre-ship advisory review (non-blocking)

- **Reviewer:** Rai
- **Scope:** Uncommitted web profile / tickets / account-menu / sign-out UI on `feat/web-profile-and-tickets` (worktree `web-profile`). Files: account-profile, account-tickets, account-control, admin-catalog, sign-out-confirm, profile-mobile, globals.css, next.config.ts.
- **Gate:** Coordinator-selected non-blocking pre-ship RAI review. Advisory unless a Critical Violation is found.
- **Verdict:** 🟡 Yellow
- **Critical policy violation:** None. No hardcoded secrets, no SQL/command/path injection, no harmful content, no critical deceptive pattern.
- **Findings (advisory):**
  1. Privacy — account menu falls back to the signed-in email when name is empty (header PII on shared screens).
  2. Privacy / session — in-flight profile and ticket fetches can restore PII/booking data after a cross-tab sign-out because completion handlers do not re-check the session.
  3. Transparency — `collapseTicketsByEvent` hides distinct bookings for the same show, so the tickets list can under-represent what the user purchased.
  4. Confirmation UX — sign-out dialog copy is unclear (`are you want to signout`); Yes/No mapping is honest (Yes clears session, No/overlay cancel). Missing Escape/focus handling is accessibility advisory.
  5. Security posture — `DEV_API_PROXY` rewrite is env-gated with no hardcoded destination; keep unset outside local verification. Client mobile check is format-only.
- **Positive:** Admin menu now uses `isAdminSession` (role) instead of a display-name check. Sign-out requires confirm, then `clearSession` + navigate home. Profile/tickets listen for session clear. Own-profile email/mobile display is purpose-limited to the signed-in user.
- **Secrets:** None observed in reviewed diffs. `.env` not read.

## 2026-12-19T08:22:00+05:30 — Pre-ship RAI review (Linus uncommitted web UI)

- **Reviewer:** Rai
- **Scope:** Uncommitted work on `feat/public-dev-signin-name-tickets` in worktree `public-dev-fixes`. Branch is even with `origin/main`; review is the working-tree delta only.
- **Files reviewed:** `apps/web/src/app/account/page.tsx`, `apps/web/src/app/globals.css`, `apps/web/src/components/account-tickets.tsx`, untracked `apps/web/src/lib/ticket-groups.ts`, untracked `apps/web/scripts/check-upcoming-tickets.mjs`.
- **Author claims independently checked:** (1) sign-in/sign-up gap CSS — present. (2) account dropdown stored admin name — **not in this diff**; `account-control.tsx` unchanged; current committed UI already prefers `session.user.name`. (3) `/account` Upcoming catalog fallback — present.
- **Gate:** Coordinator-requested pre-ship RAI review. Advisory unless a Critical Violation is found. Rai does not implement or decide product behavior.
- **Verdict:** 🟡 Yellow
- **Critical policy violation:** None. No hardcoded secrets, no SQL/command/path injection, no harmful content. Catalog fallback is misleading under Tickets/Upcoming but cards do not claim ticket ownership (no qty/price/reference; CTA is "View event"; links go to public show pages).
- **Findings (advisory):**
  1. Transparency — when the signed-in user has no future personal bookings, `/account` Tickets → Upcoming lists public catalog events. A user can read those cards as bookings they hold. HOW: keep the fallback only with copy that these are events to browse, not tickets owned; or keep Upcoming empty when there are no personal bookings.
  2. Privacy / session — in-flight `getMyTickets` / catalog completion still writes ticket state after a cross-tab sign-out because handlers do not re-check the session. Pre-existing; this change keeps and extends the path. HOW: ignore stale completions when `readSession()` no longer has the token used for the request.
  3. Claim mismatch — dropdown name is out of this uncommitted set. Prior Yellow still applies on committed UI: empty name falls back to email in the header.
- **PII / other users' tickets:** Fallback calls public `GET catalog/shows` (published shows, active venues). Personal list still uses `GET bookings/my-tickets`, scoped to `req.user.id` and confirmed bookings; `myTickets` does not join `user`. No other-user ticket leak observed in this diff. Catalog cards do not render attendee fields.
- **Injection:** `city` is encoded with `URLSearchParams`; catalog filters are parameterized. Show links use `encodeURIComponent`. React text nodes; no new HTML injection. Check script writes only under `os.tmpdir()` with fixed filenames.
- **Secrets:** None observed in the reviewed diff. `.env` not read.
- **Out of scope advisory:** This change does not touch `GET /admin/bookings`. Pre-existing: `AdminService.listBookings` `leftJoinAndSelect`s `booking.user` and spreads the entity, so nested `passwordHash` / `refreshTokenHash` can leave the API. Admin UI type only declares id/name/email. Route separately to Basher; do not treat as introduced by this web diff.
- **Positive:** CSS-only auth spacing. Catalog fallback is skipped when the user has upcoming personal tickets. Signed-out users still hide the tickets section. Check script uses fixture titles, not live credentials.

## 2026-12-24T16:41:00+05:30 — Advisory RAI review (Theatres images + booking mobile)

- **Reviewer:** Rai
- **Scope:** Uncommitted worktree `theaters-mobile-dev` vs `origin/main` on `feat/public-dev-theaters-images-mobile`. Files: `apps/web/src/app/category/[category]/page.tsx`, `apps/web/src/app/globals.css`, `apps/web/src/components/checkout-form.tsx`, `apps/web/src/lib/profile-mobile.ts`, untracked `apps/web/src/lib/profile-mobile.test.ts`, `apps/web/package.json`.
- **Request:** Show Theatres catalog images; booking mobile exactly 10 digits and not all the same digit, else `enter valid number`.
- **Gate:** Advisory/background for a user-facing bugfix. Not a blocking gate. Rai does not implement, pair, or approve merge.
- **Verdict:** 🟡 Yellow
- **Critical policy violation:** None. No hardcoded secrets, no SQL/command/path injection, no harmful content.
- **Findings (advisory):**
  1. Security posture / validation — checkout now rejects non-10-digit and repeated-digit mobiles in the browser with `enter valid number`, but `POST /bookings` still uses `CreateBookingDto` `@Matches(/^\+?[0-9]{10,15}$/)` (10–15 digits, optional `+`, no repeated-digit check). A signed-in caller can skip the form. HOW: apply the same 10-digit, non-repeated-digit rule on the API DTO/service.
- **PII:** Client error copy does not echo the mobile. Changed checkout/profile-mobile files do not log the number. Booking still sends `attendeeMobile` to the API and Razorpay prefill (purpose-limited, pre-existing). Nest `ValidationPipe` default messages do not include the submitted value. Tests use fixture digits only.
- **Injection:** Category allowlist + `URLSearchParams` for city/category; show links use `encodeURIComponent`; images go through existing `mediaSrc` into React `<img src>`; checkout mobile is JSON, not HTML. CSS is layout-only.
- **Secrets:** None observed in the reviewed diff. `.env` not read. `package.json` only adds the new unit test to the test script.
- **Positive:** Category cards now render catalog photos with `alt={showTitle(show)}`. Checkout blocks submit until the mobile rule passes; invalid copy is generic.
