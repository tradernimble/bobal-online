# Linus history

- 2026-12-06: P3 Home live catalog + catalog client errors — `getCatalogShows`/`getCatalogCities` throw on failure; `getCatalogShow` null only on 404; Home Upcoming/Elsewhere prefer live `startingPricePaise` + `showtimes[0]`; category/show/checkout distinguish error vs empty. Inbox `linus-p3-home-catalog-errors.md`. `pnpm --filter @bobal/web typecheck` green.
- 2026-12-06: P2 admin UI — soft-deactivate venue/showtime/ticket-type via PATCH `active`; keep inactive children visible for reactivate; form `mediaUrl` + showtime `endsAt`; client `isAdminSession` role gate. Inbox `linus-p2-admin-soft-deactivate-ux.md`. `pnpm --filter @bobal/web typecheck` green.
- 2026-12-12: Mobile show cards read `startingPricePaise` (omit the line when null) and showtimes format the UTC wall clock, matching the website. Device-local `getHours`/`getDate` shifted 04:30Z to 10:00 am IST. Inbox decision: mobile showtimes are the admin wall clock on the UTC fields.
- 2026-12-12: Show-detail photo well reuses EventCardPhotos (1s, translateX, 400ms ease-out, visibility pause, reduced-motion still). Empty mediaUrls keeps the single-image fallback. Home cards unchanged.

## 2026-12-16 — web profile icon and tickets
Signed-in header is a currentColor person icon. Sign out is only inside the menu. /account keeps username read-only and saves only changed email or mobile. Ticket groups compare the UTC wall-clock end (or start) with the Asia/Kolkata clock. Browser check used a local session because the API was not running; Upcoming/Previous empty copy was not seen live.

## 2026-12-16 — live profile check
Signed in as the documented seed admin on the worktree web app. Header icon menu has Profile and Sign out. /account username is not an input. Mobile save and restore succeeded. Tickets rendered Upcoming empty and Previous rows. Sign out returned the header Sign in button. Did not attempt a 409; no second account was available.

## 2026-12-19 — web profile lock, tickets, menu, sign-out
Profile email/mobile stay read-only until the pencil. Mobile edit rejects non-10-digit and repeated-digit values. Account tickets keep Upcoming and Previous, and collapse to one card per event. Admin menu order is name, Profile, Admin, Sign out. Sign out confirms with Yes/No and lands on home. Worktree UI on :3002 proxied `/api/v1` to https://dev.bobal.online because live CORS allows only that origin. Live admin my-tickets returned 7 distinct Odisha Theatre Showcase bookings, all 12 Dec, so Upcoming stayed empty after collapse. Inbox: linus decisions for ticket collapse and profile/sign-out.

## 2026-12-19 — public sign-in gap, admin name, upcoming tickets
Worktree `.worktrees/public-dev-fixes` on `feat/public-dev-signin-name-tickets` from origin/main a868b5a. Sign-in/sign-up shared form now has a 16px gap between password and the submit button; live site gap was 0. Live admin login and /auth/me still return name Bobal Admin and no other person-name field, so the menu keeps that stored name. Admin my-tickets are still 7 past Odisha Theatre Showcase bookings on 12 Dec. /account Upcoming now lists live catalog events movie testing (20 Dec) and magic show (23 Dec) when the user has no future bookings; Previous stays the collapsed past booking. Local Next on :3003 proxied the live API. Not committed.

## 2026-12-24T16:41:00+05:30 — theatres listing photos and booking mobile check
Worktree `.worktrees/theaters-mobile-dev` on `feat/public-dev-theaters-images-mobile` from origin/main 13ab842. Live DEV Theatres cards showed only "Experience image" / "Image unavailable" because the category page never rendered `<img>`, even though catalog `mediaUrls` and `https://dev.bobal.online/uploads/...` returned 200. Listing cards now use the first gallery photo, then `imageUrl` / `coverImageUrl` / `mediaUrl`, and keep the placeholder only when the catalog has none. Checkout mobile now reuses the profile 10-digit / repeated-digit rules and shows exactly `enter valid number`; Hold tickets stays disabled while invalid. Local Next on :3004 used the live DEV catalog. Desktop and 390px listing photos loaded. Not committed. Live DEV stays unchanged until deploy.
