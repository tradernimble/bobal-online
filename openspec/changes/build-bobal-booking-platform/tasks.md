# Tasks

## 1. Monorepo and platform scaffold

- [x] 1.1 Initialize pnpm/npm workspace with `apps/api`, `apps/web`, `apps/mobile`, and `packages/shared`; verify workspace install succeeds from repo root
- [x] 1.2 Scaffold NestJS API with ConfigModule, health endpoint `GET /api/v1/health`, and Swagger; verify health returns 200 locally
- [x] 1.3 Connect TypeORM to Postgres with a first migration for empty schema bootstrap; verify migration runs against local Postgres
- [x] 1.4 Scaffold Next.js App Router app with shared brand tokens (teal `#012626`, orange CTA, yellow accent) and base layout; verify `next dev` renders a branded shell
- [x] 1.5 Scaffold Expo React Native app that can call the API health URL; verify app starts and health fetch succeeds in dev

## 2. Identity and auth

- [ ] 2.1 Add User entity/migration (email, mobile, name, password hash, role) and register/login DTOs; verify migration applies
- [ ] 2.2 Implement register and login endpoints issuing JWT access (+ refresh strategy); verify unit/e2e tests for success and duplicate email/mobile
- [ ] 2.3 Protect routes with auth guard and role check for admin; verify unauthorized requests return 401 and non-admin admin routes return 403
- [ ] 2.4 Build web Sign in / Sign up screens wired to auth API; verify session persists across refresh for a logged-in user

## 3. Catalog domain and discovery API

- [ ] 3.1 Add entities/migrations for City, Venue, Show, Showtime, TicketType (inventory + price in paise) and fee settings; verify schema matches design model
- [ ] 3.2 Implement public catalog APIs: list by city/category, search, show detail; verify API tests cover empty city, match/no-match search, and unpublished not-found
- [ ] 3.3 Seed Odisha demo cities, Ravindra Mandap-style venue, and a bookable theatre show with two ticket types; verify seed script populates browsable data

## 4. Admin catalog

- [ ] 4.1 Implement admin CRUD endpoints for venues, shows, showtimes, ticket types, and publish/unpublish; verify admin e2e can publish a show that then appears in public catalog
- [ ] 4.2 Build Next.js `/admin` UI for creating/editing shows and ticket inventory; verify an admin can publish a show and see it on the customer home/category list

## 5. Show booking

- [ ] 5.1 Implement create-booking endpoint (attendee name/mobile/email, quantity, ticket type) with transactional inventory hold and fee breakdown; verify tests for success and insufficient inventory
- [ ] 5.2 Implement hold expiry job that cancels pending bookings and restores inventory; verify expired booking releases tickets
- [ ] 5.3 Implement customer “my tickets” endpoint for confirmed bookings; verify auth user only sees own tickets
- [ ] 5.4 Build web Theater details and Checkout screens from Figma (quantity, ticket type, fee summary); verify draft booking appears with correct To Pay amount

## 6. Razorpay payments

- [ ] 6.1 Integrate Razorpay order creation for pending bookings; verify order amount equals booking total in test mode
- [ ] 6.2 Implement payment verification (signature) that confirms booking and records Payment; verify valid signature confirms and invalid signature does not
- [ ] 6.3 Implement Razorpay webhook handler with signature verification and idempotent status updates; verify captured/failed webhook paths update booking correctly
- [ ] 6.4 Wire web checkout to Razorpay Checkout (no raw card storage); verify test payment reaches confirmed booking state

## 7. Booking notifications

- [ ] 7.1 Add NotificationLog entity and `POST /api/v1/notifications/booking-confirmation` (or equivalent) that accepts a confirmed booking id; verify unconfirmed/unknown bookings are rejected and confirmed bookings are accepted
- [ ] 7.2 Implement SMTP email sender (From `notification@bobal.online`, no ESP) for confirmation content; verify one successful send is logged with that From address
- [ ] 7.3 Implement WhatsApp Cloud API sender in Nest using the jaspers-market Graph API template-send pattern (`POST /{phone_number_id}/messages`); verify template payload includes show, venue, datetime, ticket ref and failures log without unconfirming
- [ ] 7.4 Wire booking confirm to call the notifications API with idempotency per channel; verify duplicate triggers do not double-send email or WhatsApp

## 8. Web customer experience polish

- [ ] 8.1 Implement Home, category navigation, search, city selector, and footer per Figma; verify city filter and category navigation show seeded shows
- [ ] 8.2 Implement booking confirmation page with ticket reference after payment; verify confirmed booking details render
- [ ] 8.3 Document local env vars (DB, JWT, Razorpay, SMTP, `NOTIFICATION_FROM_EMAIL=notification@bobal.online`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, template name/locale) in README; verify documented startup commands work from a clean checkout

## 9. React Native customer app

- [ ] 9.1 Implement mobile auth screens against API; verify register/login obtains tokens usable for subsequent calls
- [ ] 9.2 Implement mobile home, show detail, checkout, Razorpay SDK payment, and ticket list; verify end-to-end test booking in test mode produces a confirmed ticket
- [ ] 9.3 Implement mobile confirmation UX showing ticket reference after payment; verify ticket appears in Bookings tab

## 10. End-to-end verification

- [ ] 10.1 Run API test suite and fix failures; verify all auth, catalog, booking, payment, and notification tests pass
- [ ] 10.2 Walk web happy path (discover → checkout → Razorpay test pay → email/WhatsApp logs → ticket view) and record any gaps; verify booking is confirmed with notifications logged
- [ ] 10.3 Walk mobile happy path against the same API; verify confirmed ticket matches web booking record

## Workflow follow-up

- Archive the change after implementation review is satisfied.
- Sync/archive so main `openspec/specs/` reflects the new capabilities.
