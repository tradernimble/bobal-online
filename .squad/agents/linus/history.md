# Linus history

- 2026-12-06: P3 Home live catalog + catalog client errors — `getCatalogShows`/`getCatalogCities` throw on failure; `getCatalogShow` null only on 404; Home Upcoming/Elsewhere prefer live `startingPricePaise` + `showtimes[0]`; category/show/checkout distinguish error vs empty. Inbox `linus-p3-home-catalog-errors.md`. `pnpm --filter @bobal/web typecheck` green.
- 2026-12-06: P2 admin UI — soft-deactivate venue/showtime/ticket-type via PATCH `active`; keep inactive children visible for reactivate; form `mediaUrl` + showtime `endsAt`; client `isAdminSession` role gate. Inbox `linus-p2-admin-soft-deactivate-ux.md`. `pnpm --filter @bobal/web typecheck` green.
- 2026-12-12: Mobile show cards read `startingPricePaise` (omit the line when null) and showtimes format the UTC wall clock, matching the website. Device-local `getHours`/`getDate` shifted 04:30Z to 10:00 am IST. Inbox decision: mobile showtimes are the admin wall clock on the UTC fields.
- 2026-12-12: Show-detail photo well reuses EventCardPhotos (1s, translateX, 400ms ease-out, visibility pause, reduced-motion still). Empty mediaUrls keeps the single-image fallback. Home cards unchanged.

## 2026-12-16 — web profile icon and tickets
Signed-in header is a currentColor person icon. Sign out is only inside the menu. /account keeps username read-only and saves only changed email or mobile. Ticket groups compare the UTC wall-clock end (or start) with the Asia/Kolkata clock. Browser check used a local session because the API was not running; Upcoming/Previous empty copy was not seen live.

## 2026-12-16 — live profile check
Signed in as the documented seed admin on the worktree web app. Header icon menu has Profile and Sign out. /account username is not an input. Mobile save and restore succeeded. Tickets rendered Upcoming empty and Previous rows. Sign out returned the header Sign in button. Did not attempt a 409; no second account was available.
