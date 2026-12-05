# Bobal Online

Booking platform workspace for the Bobal web, API, and mobile applications.

## Requirements

- Node.js 20.9 or newer
- pnpm 10
- PostgreSQL for API data and migrations

## Install and run

```sh
pnpm install
pnpm dev:api
pnpm dev:web
pnpm dev:mobile
```

The web app is at `http://localhost:3000`, the API at `http://localhost:3001`,
and Swagger UI at `http://localhost:3001/api/docs`. The API health check is
`GET http://localhost:3001/api/v1/health`.

Copy `.env.example` to `.env` and set `DATABASE_URL` before using database
features. Run the initial migration with `pnpm db:migrate`. The health route
does not require a live database connection.

The local Postgres container can be started with `pnpm db:up` and stopped with
`pnpm db:down`.

For a physical mobile device or Android emulator, set `EXPO_PUBLIC_API_URL` to
an API host the device can reach before starting Expo.

## Workspace

- `apps/api` — NestJS REST API, Swagger, and TypeORM/PostgreSQL
- `apps/web` — Next.js App Router customer shell
- `apps/mobile` — Expo React Native app with API health check
- `packages/shared` — shared Bobal brand tokens and API types
