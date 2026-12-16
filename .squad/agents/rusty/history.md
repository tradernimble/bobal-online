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

## 2026-12-11 — Upcoming Events covers 400 on /uploads

- Live catalog returns relative `/uploads/<uuid>.jpg` for Testing, konark, and Jatra. The homepage already requests `https://dev.bobal.online/uploads/<file>`. Those URLs, and a missing filename, return nginx 400 Request Header Or Cookie Too Large. `/api/` reaches Express; `/uploads` does not. Same host, no separate API origin.
- Cause: nginx `location /` sends `/uploads` to Next, and the rewrite target is the public host (`NEXT_PUBLIC_API_URL` minus `/api/v1`), so the proxy loops. `rsync --delete` also had no exclude for gitignored `apps/api/uploads/`.
- Fix (not deployed): nginx `location /uploads/` proxies to `127.0.0.1:3111` with the path intact; `API_ORIGIN=http://127.0.0.1:3111` before the web build; rsync excludes `apps/api/uploads/`. Contract test `.github/scripts/upload-routing.test.mjs` (2 passed; mutations of the exclude and of a path-stripping `proxy_pass` failed the test).
- Learning: a cover URL on the site host is not served by Nest until nginx has an explicit `/uploads` location. Do not point the Next `/uploads` rewrite at that same public host.
