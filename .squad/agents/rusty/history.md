# Rusty — History

## 2026-12-05 — Booking confirmation HTML email

- Upgraded booking confirmation from text-only `sendMail` to branded multipart (`html` + `text`).
- Extracted maintainable template at `apps/api/src/notifications/templates/booking-confirmation.email.ts` with hardcoded Bobal brand hex (teal/orange/yellow/cream/ink) for email clients.
- Amount shown as INR via `Intl` (`paise / 100`), not raw paise; show datetime formatted `en-IN` / `Asia/Kolkata`.
- Unit tests: template + service (8 passed). Smoke: SMTP send to `msunil037@gmail.com` succeeded (`messageId` returned); no secrets logged.
- Learning: keep email CSS fully inline + table layout; never depend on `@bobal/shared/brand.css` in outbound mail.

## 2026-12-08 — WhatsApp named template params

- Meta `(#100) Invalid parameter` (Parameter name is missing or empty) for approved template `bobalticketqr`.
- Updated `sendWhatsApp` body params to include `parameter_name` for named vars: customer_name, event_name, booking_id, event_datetime, ticket_count.
- Header IMAGE (QR), phone normalization, and email path unchanged.
- `pnpm --filter @bobal/api typecheck` and `build` both passed.
