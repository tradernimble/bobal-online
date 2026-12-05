# Proposal

## Why

Odisha theatre and cultural events still rely on fragmented or offline ticketing. Bobal ("Click . Book . Done!") needs a single booking platform so customers can discover shows, pay online, and receive a confirmed ticket with email and WhatsApp proof—starting with theatres and expanding to other local experiences.

## What Changes

- Greenfield monorepo for **Bobal Online**: NestJS API, Postgres + TypeORM, Next.js web, React Native mobile.
- Customer discovery for theatres (primary), plus catalog browsing for Movies, Eco-retreats, Resorts, and Water aligned with the Figma IA.
- Show detail and checkout flow: attendee name/mobile, ticket quantity and type, fee breakdown (ticket + Bobal fee + GST), Razorpay payment, ticket confirmation.
- First-party Nest notifications API that triggers email (From `notification@bobal.online` via SMTP) and WhatsApp (Meta Cloud API, patterned on whatsapp-business-jaspers-market) when a booking is confirmed—no ESP/BSP middlemen (Resend, SendGrid, Twilio, Gupshup).
- Sign-in / account support for customers; admin tooling to publish venues, shows, showtimes, and ticket types.
- Customer web UI MUST match Figma frames as-is (Home, Theater details, Checkout, branding)—not a loose reinterpretation. Exception: payment collection uses Razorpay Checkout instead of Figma’s custom card/UPI fields.

## Capabilities

### New Capabilities
- `identity/user-auth`: Customer sign-in/sign-up and session identity used across web and mobile.
- `catalog-discovery`: City-scoped browsing of venues/shows by category, search, and show detail pages.
- `show-booking`: Create and manage bookings (quantity + ticket type), inventory checks, and confirmed tickets.
- `payments-razorpay`: Create Razorpay orders, verify payment, and mark bookings paid/failed.
- `booking-notifications`: Expose an API to trigger booking confirmations; send email via SMTP and WhatsApp via Meta Cloud API.
- `admin-catalog`: Operators create and manage venues, shows, showtimes, ticket types, and fees.
- `web-ui-figma`: Customer-facing Next.js screens match the Figma source of truth for layout, copy, hierarchy, and tokens.

### Modified Capabilities
- (none — greenfield; no existing specs)

## Impact

- New apps: `apps/api` (NestJS), `apps/web` (Next.js), `apps/mobile` (React Native), shared packages as needed.
- External systems: Razorpay; own SMTP for mail From `notification@bobal.online`; Meta WhatsApp Cloud API (send pattern from whatsapp-business-jaspers-market). No third-party notification SaaS.
- Data store: PostgreSQL via TypeORM entities and migrations.
- Design source of truth: [Figma — Poushali's Work / Bobal.Online](https://www.figma.com/design/6Pm3ybwH6fDEZuKgD7dPWW/Poushali-s-Work?node-id=0-1) — file `6Pm3ybwH6fDEZuKgD7dPWW`; nodes Home `296:444`, Theater details `296:814`, Checkout `296:1198`. Implement via Figma MCP design context/screenshots.
- Assumption for v1: **bookable inventory is theatre/show events**; other categories appear in navigation and discovery, with booking enabled when catalog records exist. Seat maps are out of scope for v1 (Figma checkout uses quantity + ticket type, not seat selection).
