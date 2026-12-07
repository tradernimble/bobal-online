# Rusty — History

## 2026-12-05 — Booking confirmation HTML email

- Upgraded booking confirmation from text-only `sendMail` to branded multipart (`html` + `text`).
- Extracted maintainable template at `apps/api/src/notifications/templates/booking-confirmation.email.ts` with hardcoded Bobal brand hex (teal/orange/yellow/cream/ink) for email clients.
- Amount shown as INR via `Intl` (`paise / 100`), not raw paise; show datetime formatted `en-IN` / `Asia/Kolkata`.
- Unit tests: template + service (8 passed). Smoke: SMTP send to `msunil037@gmail.com` succeeded (`messageId` returned); no secrets logged.
- Learning: keep email CSS fully inline + table layout; never depend on `@bobal/shared/brand.css` in outbound mail.
