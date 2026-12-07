# Design

## Context

Greenfield repo with OpenSpec only; no application code yet. Product UI and IA come from Figma (Home, Theater details, Checkout, branding). Stack is fixed by the product owner: Next.js web, NestJS API, Postgres + TypeORM, React Native mobile, Razorpay payments, email + WhatsApp confirmations. See proposal.md for motivation and capability list.

## Goals / Non-Goals

**Goals:**
- Shared NestJS API and Postgres model serving Next.js and React Native.
- End-to-end theatre booking: discover → checkout → Razorpay → confirm → notify.
- Admin path to seed and operate catalog.
- Customer web UI matches Figma frames as-is (structure, copy, hierarchy, tokens)—not a reinterpretation.

**Non-Goals:**
- Seat-map / assigned seating (v1 is quantity + ticket type).
- Full multi-tenant marketplace for third-party organizers.
- Collecting card/UPI credentials in our own forms (use Razorpay Checkout / Payment SDK).
- Redesigning or “improving” Figma layouts/copy without an explicit product decision.
- Third-party notification SaaS (Resend, SendGrid, Twilio, Gupshup, etc.)—use Nest notifications API + SMTP + Meta Cloud API only.
- Porting the jaspers-market Express webhook chatbot (only the Cloud API send pattern).
- Offline POS or physical printer integrations.
- Full booking flows for Eco-retreats / Resorts / Water stays beyond catalog listing when inventory models differ.

## Decisions

### 1. Monorepo layout
- **Choice:** npm/pnpm workspace with `apps/api` (NestJS), `apps/web` (Next.js App Router), `apps/mobile` (Expo React Native), optional `packages/shared` for DTOs/types and design tokens.
- **Why:** One API contract; web and mobile stay in sync; shared validation types reduce drift.
- **Alternatives:** Separate repos (higher coordination cost for greenfield); Turborepo later if build graph needs it.

### 2. Auth
- **Choice:** JWT access tokens (short-lived) + refresh tokens stored server-side or as rotated refresh cookies for web; Bearer tokens for mobile. Password hashing with bcrypt/argon2. Admin role flag on user (or separate admin users table).
- **Why:** Simple for NestJS + RN; works for both clients without OAuth dependency in v1.
- **Alternatives:** Auth0/Clerk (faster but extra cost/vendor); OTP-only (good for India later—can add).

### 3. Domain model (TypeORM / Postgres)
Core entities:
- `User` (customer/admin), `City`, `Venue`, `Show` (event), `Showtime`, `TicketType` (price + inventory), `Booking`, `BookingItem`, `Payment`, `NotificationLog`.
- Categories as enum/string on `Show`/`Venue`: theatres | movies | eco-retreats | resorts | water.
- Booking statuses: `pending_payment` → `confirmed` | `cancelled` | `expired`.
- Soft inventory: `TicketType.remaining` decremented under transaction on hold; restored on fail/expiry.
- **Why:** Matches Figma checkout (quantity, ticket type tiers ₹100/₹200, fee lines).
- **Alternatives:** Seat rows/sections (defer); event sourcing (overkill for v1).

### 4. Booking + payment sequence
1. Client creates booking (attendee name/mobile/email, quantity, ticket type) → API holds inventory in a DB transaction, returns booking + amount breakdown.
2. API creates Razorpay Order for amount; returns `key_id`, `order_id`, amount, currency.
3. Client opens **Razorpay Checkout** (web) / Razorpay RN SDK (mobile)—not custom card fields from Figma.
4. Client sends payment id + signature to verify endpoint; API verifies HMAC, marks payment captured, confirms booking, then calls the notifications API (email + WhatsApp).
5. Razorpay webhooks as backup reconciliation (idempotent).
- Hold TTL: ~10–15 minutes; cron/job releases expired holds.
- **Why:** PCI-safe; matches Razorpay best practice; Figma payment fields are UX indication of UPI/card, implemented via Razorpay UI.
- **Alternatives:** Razorpay Payment Links (worse UX); native card vault (out of scope).

### 5. Fees
- Configurable platform fee (Bobal fee) and GST on fee at admin/show or global settings; ticket price from ticket type.
- Amounts stored in paise (integer) to avoid float errors.
- **Why:** Matches checkout summary in Figma (Tickets, Bobal fee, GST on fee, To Pay).

### 6. Notifications (first-party API — no ESP/BSP)
- **Choice:** Nest `NotificationsModule` owns delivery. Booking confirmation calls an internal notifications API (e.g. `POST /api/v1/notifications/booking-confirmation`) rather than Resend/SendGrid/Twilio/Gupshup.
- **Email:** SMTP (or Nodemailer against our mail host) with HTML template + ticket reference. **From:** `notification@bobal.online`.
- **WhatsApp:** Meta WhatsApp Cloud API directly. Port the send pattern from `whatsapp-business-jaspers-market` (`services/graph-api.js` → `POST /{phone_number_id}/messages`, template payloads like `message-payloads.js`). Do **not** port the Express webhook chat bot, Redis follow-ups, or grocery marketing templates.
- Env: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LOCALE`, plus SMTP settings and `NOTIFICATION_FROM_EMAIL`.
- Create/approve a **utility** booking-confirmation template with body variables (show, venue, datetime, ticket ref)—jaspers sample has no booking template.
- Persist `NotificationLog` per channel for idempotency; failures must not unconfirm the booking.
- **Why:** Product decision—own trigger API; WhatsApp via Meta only, using the known Cloud API contract from jaspers-market.
- **Alternatives rejected:** ESP/BSP middlemen; calling Meta only from an external microservice.

### 7. Clients and Figma fidelity
- **Web:** Next.js App Router. Customer screens MUST match Figma as-is for:
  - Home — node `296:444`
  - Theater details — node `296:814`
  - Checkout — node `296:1198` (layout/summary/attendee/ticket type; payment fields replaced by Razorpay Checkout)
  - Branding / Option frames for logo and “Click . Book . Done!”
- **File:** `6Pm3ybwH6fDEZuKgD7dPWW` ([Figma link](https://www.figma.com/design/6Pm3ybwH6fDEZuKgD7dPWW/Poushali-s-Work)).
- **Process (mandatory for Squad/Linus and any implementer):** Before writing or rewriting customer UI, call Figma MCP (`create_session`, then `get_design_context` and/or `get_screenshot` for the target node). Do not invent hero copy, section order, or component layout from memory. Adapt generated context to Next.js + project tokens; keep visual hierarchy and wording from Figma.
- **Exception:** Razorpay Checkout/SDK for payment entry only; keep Figma fee summary and Confirm Payment CTA framing.
- **Mobile:** React Native (Expo) consuming same REST API; visual parity with web Figma is best-effort in v1 unless mobile frames are added.
- **Admin:** Next.js `/admin` routes protected by admin role (no separate admin app in v1; admin is not Figma-bound).

### 8. API style
- NestJS modular architecture: `Auth`, `Catalog`, `Bookings`, `Payments`, `Notifications`, `Admin`.
- REST JSON under `/api/v1/...`; OpenAPI/Swagger generated.
- Validation via class-validator DTOs; TypeORM repositories.

## Risks / Trade-offs

- [Inventory race under load] → Use row-level locks / `UPDATE ... WHERE remaining >= :qty RETURNING` inside transactions; hold TTL.
- [Webhook vs client verify race] → Idempotent confirmation keyed by booking id / payment id.
- [WhatsApp template approval delay] → Ship email via SMTP first; Cloud API sender can no-op in dev until the booking utility template is approved.
- [Figma custom payment fields vs Razorpay] → UX copy points to UPI/cards; actual fields live in Razorpay modal to avoid PCI scope.
- [Figma MCP unavailable to Squad] → Keep Figma in project `.cursor/mcp.json` / `.mcp.json`; block UI “done” without design-context pull (task 8.0 / 5.4).
- [Multi-category booking models] → Theatre shows first; other categories share catalog entity but may need later booking rules.
- [Mobile lagging web] → Shared API contracts; mobile tasks ordered after API + web booking path.

## Migration Plan

1. Init monorepo, NestJS + TypeORM migrations, seed cities/venues/demo show.
2. Auth + catalog APIs → web discovery screens.
3. Booking holds + Razorpay test mode → checkout + confirmation UI.
4. Notifications API + SMTP + Meta Cloud API test credentials behind env; approve booking WhatsApp template.
5. Admin CRUD → replace seeds with real content.
6. React Native app against same API.
7. Rollback: feature flags for payments; Razorpay test keys in non-prod; DB migrations reversible where practical.

## Open Questions

- Guest checkout without account vs require sign-in before pay? (Figma shows Sign in/Sign up; checkout collects name/mobile—leaning allow checkout with contact fields + optional account link.)
- Exact Meta-approved booking confirmation template name and body parameter order (to match Cloud API payload).
