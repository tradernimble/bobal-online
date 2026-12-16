# Design

## Context

Today the API has only `customer` and `admin` roles; admin owns cities, free-text venue creation embedded in show save, and all shows. Web checkout requires JWT before hold/pay and surfaces a sign-in error rather than a guest-first flow. Profile edit APIs and a web profile UI are missing (`GET /bookings/my-tickets` exists). See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Split operator authority: superadmin = cities, venues, vendors; vendor = own shows using master dropdowns.
- Venue master CRUD + list for dropdowns; stop creating venues as a side effect of show create.
- Customer profile (tickets, mobile, password) on web; login eye + spacing; guest checkout until pay.
- Migrate existing `admin` users to `superadmin` without breaking the seeded operator.

**Non-Goals:**
- Email/SMS invite product or password-reset via email (credential handoff is create + copy once in UI).
- Multi-vendor co-ownership of one show; marketplace payouts; vendor self-registration.
- Seat maps, fee-settings UI rewrite, or mobile feature parity beyond what already works for tickets.
- Renaming the public URL `/admin` in this change (may keep path; gate by role).

## Decisions

### 1. Roles: extend `UserRole` with `superadmin` and `vendor`; map legacy `admin` → `superadmin`
- **Choice:** Add enum values `superadmin` and `vendor`. Migration updates existing `admin` rows to `superadmin`. Guards accept `superadmin` where `admin` was required; keep reading legacy `admin` during transition if any row remains.
- **Alternatives:** Keep a single `admin` and add only `vendor` (rejected: product language and permission docs call out superadmin). Separate Vendor table without User role (rejected: reuses auth sessions already in place).

### 2. Show ownership via `show.createdByUserId` (or `vendorUserId`)
- **Choice:** Add nullable FK on `Show` to the creating user; vendors may mutate only where FK matches; superadmin may mutate any show. Backfill existing shows to the seed superadmin.
- **Alternatives:** Separate `vendors` org table with many users (overkill for v1 handoff). Soft ownership only in UI (rejected: not enforceable).

### 3. Venue list API + show DTOs take `venueId` only
- **Choice:** Add `GET` venues for operators (active filter). Change show create/update to require `venueId`; remove auto `POST venue` from the web show-save path. Superadmin UI gains a Venues tab; show form uses `<select>` of venues (optionally filtered by selected city).
- **Alternatives:** Keep free-text with “create or match by name” (rejected: duplicates and unclear master).

### 4. Vendor creation returns one-time plaintext password in create response only
- **Choice:** Superadmin form generates or accepts an initial password; API returns it once in the create response for copy/share; password stored hashed. Optional “reset password” by superadmin later can reuse the same pattern.
- **Alternatives:** Magic link email (out of scope). Force change-on-first-login flag (nice-to-have; defer unless trivial).

### 5. Checkout: guest-visible form; auth gate on Hold/Pay
- **Choice:** Keep checkout page public. On Hold/Pay click, if no session, open sign-in with `next` back to checkout (preserve show/ticket/attendee in query or sessionStorage), then resume the same action. Do not redirect away on first paint.
- **Alternatives:** Fully anonymous hold with later account link (larger booking model change; out of scope). Modal auth without navigation (acceptable enhancement if `next` flow is insufficient).

### 6. Profile APIs under auth
- **Choice:** `PATCH /auth/me/mobile`, `PATCH /auth/me/password` (current + new), reuse `GET /bookings/my-tickets` for profile tickets list. Web route `/profile` (or account page) with sections.
- **Alternatives:** Put updates under `/users/me` (fine if preferred for Nest module layout).

### 7. Operator console UX
- **Choice:** Single `/admin` shell: tabs differ by role—superadmin sees Cities, Venues, Vendors, Shows (all), Bookings; vendor sees Shows (own) only, with city/venue dropdowns read-only from master APIs.
- **Alternatives:** Separate `/vendor` app (clearer isolation, more routing work; defer).

## Risks / Trade-offs

- [Role migration breaks clients that hardcode `admin`] → Mitigate with migration + treat `admin` as alias in guard for one release; update web admin gate that currently checks display name `"Bobal Admin"` to use role from session.
- [Vendors pick wrong venue across cities] → Filter venue dropdown by selected city; validate venue.cityId server-side on show create.
- [Credential shown once is lost] → Superadmin can reset vendor password; document in UI copy.
- [Guest checkout state lost after login] → Persist draft fields in `sessionStorage` keyed by showId before redirecting to sign-in.
- [Existing duplicate venues from free-text creates] → No auto-merge in this change; superadmin cleans master data manually; new creates stop the bleed.

## Migration Plan

1. Ship DB migration: role enum + show owner column; update `admin` → `superadmin`; backfill show owners.
2. Deploy API with dual-accept guards, new endpoints, stricter show DTO.
3. Deploy web: venue/vendor tabs, dropdowns, profile, login UX, checkout auth timing.
4. Rollback: revert web first; API can keep additive columns; avoid dropping enum values in the same release.

## Open Questions

- Whether force password change on first vendor login is required before production handoff (default: no).
- Whether mobile apps need the same profile password/mobile screens in this change (default: web-first; mobile later).
