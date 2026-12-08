# Bobal Online

Booking platform workspace for the Bobal web, API, and mobile applications.

## Requirements

- Node.js 20.9 or newer
- pnpm 10
- PostgreSQL for API data and migrations

## Install and run

```sh
pnpm install
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
# Set DATABASE_URL in .env (shared Postgres host/user/db; put the real password locally)
pnpm db:migrate
pnpm dev:api
pnpm dev:web
pnpm dev:mobile
```

The commands can run in separate terminals. The web app is at
`http://localhost:3000`, the API at `http://localhost:3001`, and Swagger UI at
`http://localhost:3001/api/docs`. The API health check is
`GET http://localhost:3001/api/v1/health`.

Local development uses the same shared Postgres as remote by default
(`bobal_online` on `187.127.175.19:5432`). Put the real password only in the
gitignored root `.env` — never commit it. Optional local Docker Postgres remains
available via `pnpm db:up` if you point `DATABASE_URL` at
`postgresql://postgres:postgres@127.0.0.1:55433/bobal` instead.

The API reads the root `.env`; the Next.js app reads `apps/web/.env.local`.
Configure only the services you use locally:

| Variable | Used by | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | API | PostgreSQL connection string (shared host for local + remote) |
| `API_PORT` | API | HTTP port (default `3001`) |
| `JWT_SECRET` | API | Secret used to sign auth access tokens; use a unique local value |
| `NEXT_PUBLIC_API_URL` | Web | API base URL (default `http://localhost:3001/api/v1`) |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Web | Public Razorpay Checkout key ID for test mode |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | API | Razorpay order and payment verification credentials |
| `RAZORPAY_WEBHOOK_SECRET` | API | Signature secret for Razorpay webhook reconciliation |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_SECURE` | API | Outgoing confirmation email server |
| `NOTIFICATION_FROM_EMAIL` | API | Sender address (default `notification@bobal.online`) |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WABA_ID` | API / scripts | Meta WhatsApp Cloud API credentials and account identifiers |
| `WHATSAPP_API_VERSION` | API / scripts | Graph API version used by WhatsApp management tooling |
| `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LOCALE` | API | Approved booking-confirmation template and locale |
| `WHATSAPP_OTP_TEMPLATE_NAME`, `WHATSAPP_OTP_TEMPLATE_LOCALE` | Mobile auth / scripts | Mobile-login OTP template and locale; separate from booking confirmation |
| `EXPO_PUBLIC_API_URL` | Mobile | API base URL reachable from the device/emulator |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_MOBILE`, `SEED_ADMIN_NAME` | API seed | Idempotent ADMIN user for `/admin/*` (local-dev defaults in `.env.example`) |

Never commit local `.env` files or production credentials. Leave external
credentials blank when those integrations are not enabled. If you opt into the
local Docker Postgres instead of the shared host, start it with `pnpm db:up`
and stop it with `pnpm db:down`. The health route does not require a live
database connection.

Register the mobile-login OTP authentication template with:

```sh
pnpm whatsapp:register-otp
```

The script loads the root `.env` without printing credentials, discovers and
persists `WHATSAPP_WABA_ID` when necessary, and submits a copy-code
authentication template. Use `pnpm whatsapp:register-otp -- --dry-run` to
validate its non-secret configuration without calling Meta or modifying
`.env`; `--dry-run` disables persistence automatically.

Populate the demo Odisha catalog with `pnpm db:seed` after migrations. The
same seed upserts an ADMIN user from `SEED_ADMIN_*` (see `.env.example`). Log
in via `POST /api/v1/auth/login` with that email/password to call `/admin/*`.
Do not use public register for admin — register always creates `customer`.

For a physical mobile device or Android emulator, set `EXPO_PUBLIC_API_URL` to
an API host the device can reach before starting Expo.

## Customer web design source

Figma is the source of truth for customer UI. File:
[Poushali's Work / Bobal.Online](https://www.figma.com/design/6Pm3ybwH6fDEZuKgD7dPWW/Poushali-s-Work).

| Screen | Figma node |
| --- | --- |
| Home | `296:444` |
| Theater details | `296:814` |
| Checkout | `296:1198` |

Linus and other customer UI implementers must use Figma MCP to retrieve
`get_design_context` and/or `get_screenshot` for the relevant node before
building or rewriting a customer screen. This session did not have a Figma MCP
tool, so the Home artwork and show/checkout media are brand-token placeholders,
not a claim of visual parity. The customer layouts must be compared with the
referenced frames once design context is available. Razorpay Checkout replaces
custom payment entry while retaining the booking fee summary.

The web and mobile apps use the shared API contract under `/api/v1`:
`/auth/register`, `/auth/login`, `/auth/refresh`, `/catalog/shows`,
`/catalog/shows/:id`, `/bookings`, `/payments/bookings/:bookingId/order`,
`/payments/verify`, and `/bookings/my-tickets`. Admin screens use `/admin/shows`,
`/admin/venues`, `/admin/showtimes`, and `/admin/ticket-types`. Set
`EXPO_PUBLIC_API_URL` to the full `/api/v1` base URL. Configure a Razorpay test
key in the API payment-order response; payment details are entered only in
Razorpay Checkout/SDK.

## Workspace

- `apps/api` — NestJS REST API, Swagger, and TypeORM/PostgreSQL
- `apps/web` — Next.js App Router customer shell
- `apps/mobile` — Expo React Native app with API health check
- `packages/shared` — shared Bobal brand tokens and API types
