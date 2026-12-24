- 2026-12-12: APPROVE 6a5adce mobile home startingPricePaise (omit null; drop .00) and UTC wall-clock showtimes on picker, checkout, and bookings.

## 2026-12-12 — APPROVE photo carousel always slides

Reviewed origin/fix/photo-carousel-always-slide (8c98975, 89762fd) against the always-slide request. APPROVE. Shared EventCardPhotos drops the reduced-motion still-frame, INTERVAL_MS stays 3000, translateX 400ms is exempted only on .event-card-photos img, global reduced-motion rule remains. Diff is web CSS plus the shared component. Supersedes the 1s interval and first-photo-under-reduced-motion rules for this carousel. Not merged.

## 2026-12-19 — APPROVE web profile lock, tickets, menu, sign-out

Reviewed Linus uncommitted work on feat/web-profile-and-tickets in the web-profile worktree. APPROVE. Controlling ticket reading: same event must not render repeatedly, so /account collapses to one card per show. Profile pencils, 10-digit and repeated-digit mobile rejection, admin menu order, and Yes/No sign-out to home held in the worktree browser for admin and customer sessions. Live admin tickets were 7 past bookings for one show; Upcoming stayed empty because none were future. Not merged.

## 2026-12-19 — APPROVE public DEV sign-in gap, admin name, upcoming events

Reviewed Linus uncommitted work on feat/public-dev-signin-name-tickets in the public-dev-fixes worktree. APPROVE. Sign-in password-to-button gap measured 16px at 1280 and 390. Live admin name is only Bobal Admin, so the menu label stays. Admin my-tickets are 7 past Odisha bookings; /account Upcoming now shows live catalog movie testing on 20 Dec and magic show on 23 Dec, and Previous still shows the collapsed Odisha card. Not merged.

## 2026-12-19 — Public site verification after deploy 28517395

Verified https://dev.bobal.online after SHA 2851739513eb1e32eac8c068c06ca9c5cb725e6d (deploy run 50434711324 success). No product edits, no commit.

- Sign-in gap PASS: 16px between Password and Sign in at 1280 and 390 (CDP getBoundingClientRect; margin-top 16px).
- Dropdown PASS: first item "Bobal Admin"; live GET /api/v1/auth/me name is Bobal Admin. Order: name, Profile, Admin, Sign out.
- /account PASS: Upcoming shows movie testing (20 December) and magic show (23 December). Previous shows Odisha Theatre Showcase (12 December, BOBAL-7196052C).
- Sign-out confirm works: No keeps session; Yes signs out.

## 2026-12-24 — APPROVE theatres listing photos and checkout mobile check

Reviewed Linus uncommitted work on feat/public-dev-theaters-images-mobile in the theaters-mobile-dev worktree. APPROVE. Worktree Next on :3004 against the live DEV catalog: Theatres listing painted 8 catalog /uploads/ covers and kept Image unavailable only for the two shows with no media. Checkout rejected short, long, 13-digit 7894561230748, and repeated-digit mobiles with exactly enter valid number and kept Hold tickets disabled; 9876543210 was accepted by the client check. Home cards and show-detail photos still loaded. profile-mobile tests passed. Live DEV listing remains unfixed until deploy. Not merged.
