# Linus history

- 2026-12-06: P3 Home live catalog + catalog client errors — `getCatalogShows`/`getCatalogCities` throw on failure; `getCatalogShow` null only on 404; Home Upcoming/Elsewhere prefer live `startingPricePaise` + `showtimes[0]`; category/show/checkout distinguish error vs empty. Inbox `linus-p3-home-catalog-errors.md`. `pnpm --filter @bobal/web typecheck` green.
- 2026-12-06: P2 admin UI — soft-deactivate venue/showtime/ticket-type via PATCH `active`; keep inactive children visible for reactivate; form `mediaUrl` + showtime `endsAt`; client `isAdminSession` role gate. Inbox `linus-p2-admin-soft-deactivate-ux.md`. `pnpm --filter @bobal/web typecheck` green.
