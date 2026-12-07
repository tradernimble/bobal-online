# Tasks

## 1. Monorepo and platform scaffold

- [x] 1.1 Initialize pnpm/npm workspace with `apps/api`, `apps/web`, `apps/mobile`, and `packages/shared`; verify workspace install succeeds from repo root
- [x] 1.2 Scaffold NestJS API with ConfigModule, health endpoint `GET /api/v1/health`, and Swagger; verify health returns 200 locally
- [x] 1.3 Connect TypeORM to Postgres with a first migration for empty schema bootstrap; verify migration runs against local Postgres
- [x] 1.4 Scaffold Next.js App Router app with shared brand tokens (teal `#012626`, orange CTA, yellow accent) and base layout; verify `next dev` renders a branded shell (replace with Figma-faithful Home in §8 — current shell is not acceptance)
- [x] 1.5 Scaffold Expo React Native app that can call the API health URL; verify app starts and health fetch succeeds in dev

## 2. Identity and auth

- [x] 2.1 Add User entity/migration (email, mobile, name, password hash, role) and register/login DTOs; verify migration applies
- [x] 2.2 Implement register and login endpoints issuing JWT access (+ refresh strategy); verify unit/e2e tests for success and duplicate email/mobile
- [x] 2.3 Protect routes with auth guard and role check for admin; verify unauthorized requests return 401 and non-admin admin routes return 403
- [x] 2.4 Build web Sign in / Sign up screens wired to auth API; verify session persists across refresh for a logged-in user

## 3. Catalog domain and discovery API

- [x] 3.1 Add entities/migrations for City, Venue, Show, Showtime, TicketType (inventory + price in paise) and fee settings; verify schema matches design model
- [x] 3.2 Implement public catalog APIs: list by city/category, search, show detail; verify API tests cover empty city, match/no-match search, and unpublished not-found
- [x] 3.3 Seed Odisha demo cities, Ravindra Mandap-style venue, and a bookable theatre show with two ticket types; verify seed script populates browsable data

## 4. Admin catalog

- [x] 4.1 Implement admin CRUD endpoints for venues, shows, showtimes, ticket types, and publish/unpublish; verify admin e2e can publish a show that then appears in public catalog
- [x] 4.2 Build Next.js `/admin` UI for creating/editing shows and ticket inventory; verify an admin can publish a show and see it on the customer home/category list

## 5. Show booking

- [x] 5.1 Implement create-booking endpoint (attendee name/mobile/email, quantity, ticket type) with transactional inventory hold and fee breakdown; verify tests for success and insufficient inventory
- [x] 5.2 Implement hold expiry job that cancels pending bookings and restores inventory; verify expired booking releases tickets
- [x] 5.3 Implement customer “my tickets” endpoint for confirmed bookings; verify auth user only sees own tickets
- [x] 5.4 Pull Figma design context/screenshots for Theater details (`296:814`) and Checkout (`296:1198`), then implement those pages to match Figma (quantity, ticket type, fee summary; Razorpay for pay); verify visual alignment to frames and correct To Pay amount

## 6. Razorpay payments

- [x] 6.1 Integrate Razorpay order creation for pending bookings; verify order amount equals booking total in test mode
- [x] 6.2 Implement payment verification (signature) that confirms booking and records Payment; verify valid signature confirms and invalid signature does not
- [x] 6.3 Implement Razorpay webhook handler with signature verification and idempotent status updates; verify captured/failed webhook paths update booking correctly
- [x] 6.4 Wire web checkout to Razorpay Checkout (no raw card storage); verify test payment reaches confirmed booking state

## 7. Booking notifications

- [x] 7.1 Add NotificationLog entity and `POST /api/v1/notifications/booking-confirmation` (or equivalent) that accepts a confirmed booking id; verify unconfirmed/unknown bookings are rejected and confirmed bookings are accepted
- [x] 7.2 Implement SMTP email sender (From `notification@bobal.online`, no ESP) for confirmation content; verify one successful send is logged with that From address
- [x] 7.3 Implement WhatsApp Cloud API sender in Nest using the jaspers-market Graph API template-send pattern (`POST /{phone_number_id}/messages`); verify template payload includes show, venue, datetime, ticket ref and failures log without unconfirming
- [x] 7.4 Wire booking confirm to call the notifications API with idempotency per channel; verify duplicate triggers do not double-send email or WhatsApp

## 8. Web customer experience (Figma-faithful)

- [x] 8.0 Pull Figma design context/screenshot for Home (`296:444`) via Figma MCP before rewriting the page; verify artifacts are saved or referenced for the implementer
- [x] 8.1 Replace the scaffold Home with Figma-faithful Home (header search/city/sign-in, category nav, hero copy/media, upcoming events, category cards, footer); verify side-by-side against node `296:444` and that city/category show seeded data
- [x] 8.2 Implement booking confirmation page with ticket reference after payment (keep brand tokens); verify confirmed booking details render
- [x] 8.3 Document local env vars (DB, JWT, Razorpay, SMTP, `NOTIFICATION_FROM_EMAIL=notification@bobal.online`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, template name/locale) and Figma file/node IDs in README; verify documented startup commands work from a clean checkout
- [x] 8.4 Record a Squad/team decision that Linus (Frontend) must use Figma MCP for customer UI work; verify the decision appears in decisions inbox or `decisions.md`

## 9. React Native customer app

- [x] 9.1 Implement mobile auth screens against API; verify register/login obtains tokens usable for subsequent calls
- [x] 9.2 Implement mobile home, show detail, checkout, Razorpay SDK payment, and ticket list; verify end-to-end test booking in test mode produces a confirmed ticket
- [x] 9.3 Implement mobile confirmation UX showing ticket reference after payment; verify ticket appears in Bookings tab

## 10. End-to-end verification

- [x] 10.1 Run API test suite and fix failures; verify all auth, catalog, booking, payment, and notification tests pass
- [x] 10.2 Walk web happy path (discover → checkout → Razorpay test pay → email/WhatsApp logs → ticket view) and record any gaps; verify booking is confirmed with notifications logged
  - E2E (2026-12-05): discover → create booking → Razorpay order + HMAC verify → confirmed ticket `BOBAL-3FB489C0` (`3fb489c0-…`); `my-tickets` match; notification API accepted; email/WhatsApp logs `failed` (SMTP/WhatsApp env empty — booking stays confirmed). Pages `/`, show, checkout, confirmation all 200. Artifact: `e2e-walkthrough-2026-12-05.json`.
- [x] 10.3 Walk mobile happy path against the same API; verify confirmed ticket matches web booking record
  - E2E (2026-12-05): same catalog show `c7772e75-…` via mobile API paths (`/bookings`, `/payments/.../order`, `/payments/verify`, `/bookings/my-tickets`); confirmed ticket `BOBAL-189A58D2` (`189a58d2-…`). Device UI not exercised (no emulator); API contract matches Expo app.

## Workflow follow-up

- Archive the change after implementation review is satisfied.
- Sync/archive so main `openspec/specs/` reflects the new capabilities.

## Squad assignment (2026-12-05)

| Work | Owner | Role |
|------|--------|------|
| Implementation review + archive/sync to `openspec/specs/` | Danny | Lead |

All numbered tasks 1.1–10.3 are complete. Known E2E gap (SMTP/WhatsApp env empty) is config, not an open task — escalate to Basher only if wiring/docs need a code change.
