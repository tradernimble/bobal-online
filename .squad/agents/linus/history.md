# Linus history

- 2026-12-06: P3 Home live catalog + catalog client errors — `getCatalogShows`/`getCatalogCities` throw on failure; `getCatalogShow` null only on 404; Home Upcoming/Elsewhere prefer live `startingPricePaise` + `showtimes[0]`; category/show/checkout distinguish error vs empty. Inbox `linus-p3-home-catalog-errors.md`. `pnpm --filter @bobal/web typecheck` green.
- 2026-12-06: P2 admin UI — soft-deactivate venue/showtime/ticket-type via PATCH `active`; keep inactive children visible for reactivate; form `mediaUrl` + showtime `endsAt`; client `isAdminSession` role gate. Inbox `linus-p2-admin-soft-deactivate-ux.md`. `pnpm --filter @bobal/web typecheck` green.
- 2026-12-12: Mobile show cards read `startingPricePaise` (omit the line when null) and showtimes format the UTC wall clock, matching the website. Device-local `getHours`/`getDate` shifted 04:30Z to 10:00 am IST. Inbox decision: mobile showtimes are the admin wall clock on the UTC fields.
- 2026-12-12: Show-detail photo well reuses EventCardPhotos (1s, translateX, 400ms ease-out, visibility pause, reduced-motion still). Empty mediaUrls keeps the single-image fallback. Home cards unchanged.
