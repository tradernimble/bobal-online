# Project Context

- **Project:** bobal
- **Created:** 2026-12-05

## Core Context

Agent Basher initialized and ready for work.

## Recent Updates

📌 Team initialized on 2026-12-05

## Learnings

- 2026-12-05: Local root .env SMTP fields filled for booking-confirmation email. Existing NotificationsService SMTP wiring was already correct (no code change). GoDaddy SMTP on 587 accepted a smoke send; NotificationLog email status=sent. Nest live endpoint not exercised due to Show.mediaUrl TypeORM error and remote DB schema gap (smoke used mirrored sendEmail path + local Docker DB).
- 2026-12-05: Recipient smoke to msunil037@gmail.com. No confirmed bookings in DB — created disposable confirmed booking `BOBAL-SMOKE-E1C9A60D`, sent via mirrored NotificationsService.sendEmail (GoDaddy smtpout.secureserver.net:587, from notification@bobal.online). NotificationLog email status=sent; providerMessageId `<44c36a29-76f0-2f5f-3d31-9eeade4ba808@bobal.online>`. Disposable booking + log cleaned up afterward; production booking rows unchanged. Scratch: `.squad/scratch/smtp-recipient-smoke.mjs`.
- 2026-12-05: Owned web-ui-tailwind-alignments 5.2 after Linus+Rusty lockout. Playwright true viewports (1440/390) required — prior 788×500 pane shots were REJECT. Seeded show `c866f626-…`, API :3001, web :3003. Theater light-theme needed Figma ink icons + clock + 4-card Elsewhere fallback. Inbox: `basher-web-ui-tailwind-52-revision.md`; evidence `.squad/scratch/basher-5.2/`.
- 2026-12-06: P2 API slice — admin Create/Update DTOs + class-validator; soft-deactivate via PATCH `active` (venue/showtime/ticket-type); CatalogService filters `venue.active`; inbox `basher-p2-admin-dto-discovery.md`. Typecheck + 22 admin/catalog tests green.
- 2026-12-06: P3 catalog list enrichment — `GET /catalog/shows` adds `startingPricePaise` (min active ticket) + active `showtimes` (startsAt/endsAt); detail also exposes `startingPricePaise`. Batch In() loads (no N+1). Inbox: `basher-p3-catalog-list-enrichment.md`. Typecheck + 7 catalog.service.spec tests green.
- 2026-12-07: OpenSpec doc sync (advisory #1) — updated main `catalog-discovery` + `admin-catalog` specs for list `startingPricePaise`/active showtimes, soft-deactivate via PATCH `active`, and `venue.active` discovery gate. No product code. Inbox: `basher-openspec-doc-sync.md`. `openspec validate --specs` 7/7.

## 2026-12-11 — debug APK missing JS bundle

- Red screen is native `loadScriptFromAssets` failing because `assembleDebug` skipped bundling (`debuggableVariants` defaulted to `debug`).
- Fix: `debuggableVariants = []` in `apps/mobile/android/app/build.gradle` so `createBundleDebugJsAndAssets` runs `expo export:embed` and packages `index.android.bundle`. Added direct `expo-asset@~11.0.5` or Metro cannot resolve `hashAssetFiles` from the app root.
- Could not rebuild `bobal.apk` here: no JDK 17 (JDK 23 only), no Android SDK, no adb device. APK path was already empty (gitignored).

## 2026-12-11 — Windows assembleDebug embeds the bundle

JDK 17 was missing (only JDK 23). Installed Temurin 17.0.21.1 at `C:\Program Files\Eclipse Adoptium\jdk-17.0.21.10002-hotspot` and used it as JAVA_HOME for the build only. Android SDK was missing; installed cmdline-tools 19.0 plus platform-tools, platforms;android-35, build-tools;35.0.0, and ndk;26.1.10909125 under `%LOCALAPPDATA%\Android\Sdk`. CMake 3.22.1 was pulled in by the native build.

`assembleDebug` first failed because Windows `cliPath()` passes `--entry-file index.ts`, and Expo Metro's server root is the pnpm workspace, so it looked for `./index.ts` at the repo root. Linux CI already passes an absolute path. `apps/mobile/android/app/build.gradle` now repeats `--entry-file` with the absolute `index.ts` path (`arg` keeps the last one). `debuggableVariants = []` is unchanged.

Result: `app-debug.apk` 125,956,165 bytes, contains `assets/index.android.bundle` (uncompressed 963,048). Copied to `apps/web/public/downloads/bobal.apk`. No adb device and no AVD, so the phone was not updated.

## 2026-12-12 — retry a flaky debug APK build once

Deploy job build-apk step "Build debug APK" exited after about 40s on a fresh runner (run 48964117692, SHA c8da7ff). The same SHA shape succeeded on rerun (run 48954816249, c7515ff, attempt 2). One retry of `./gradlew assembleDebug --no-daemon --stacktrace` after a 15s sleep is now in `.github/workflows/deploy.yml`. The first failure sits inside `if !` so `set -euo pipefail` does not abort before the retry; a second failure fails the step. Fast-forwarded f54488f037fdfbb10348584f15894586f3209d0d onto main (c8da7ff..f54488f). Architectures, signing, debuggableVariants, and the deploy job were left unchanged. The Actions run starts after the push and was not checked here.

## 2026-12-16 — Profile API

Added GET and PATCH /api/v1/auth/me on feat/web-profile-and-tickets. Both require the bearer access token and load the caller by id. PATCH accepts email and/or mobile only. A new access token is signed only when the email value changes; the shared refresh hash is left alone so web and mobile keep the same refresh token. name is not stored. Duplicate email or mobile returns 409 "Email or mobile already registered". Did not commit.

## 2026-12-19 — Live DEV API investigation (admin name + upcoming tickets)

Live base: https://dev.bobal.online/api/v1. Seeded admin login succeeded. POST /auth/login user and GET /auth/me both return name "Bobal Admin" with fields id, name, email, mobile, role. User entity stores name; PATCH /auth/me does not accept name. Corrected 2026-12-16 note: name is stored and returned; it is not PATCH-updatable.

GET /bookings/my-tickets returned 7 confirmed admin bookings, all Odisha Theatre Showcase on 2026-12-12. None start or end on/after 2026-12-19. Catalog upcoming: movie testing 2026-12-20 and magic show 2026-12-23. Those future confirmed bookings belong to another customer and appear on GET /admin/bookings, not on admin my-tickets. Empty Upcoming is data, not an API date filter. No API change required for the two complaints. Live admin bookings payload currently includes nested password hashes; values not recorded here. No product code changed.

## 2026-12-19 — Ship public-dev sign-in gap and upcoming catalog events

Committed 2851739513eb1e32eac8c068c06ca9c5cb725e6d on feat/public-dev-signin-name-tickets with the five reviewed files only. Fast-forwarded main from a868b5a and pushed origin main. origin/main is 2851739513eb1e32eac8c068c06ca9c5cb725e6d. Deploy workflow run 50434711324 started for that SHA (in_progress at ship). Left uncommitted: worktree apps/web/tsconfig.tsbuildinfo; main checkout .squad history/decisions and .worktrees/. Did not edit product source after review.

## 2026-12-24T16:41:00+05:30 — Live DEV Theatres images and booking mobile diagnosis

Read-only check of https://dev.bobal.online. Catalog slug is `theatres`. `GET /api/v1/catalog/shows?category=theatres&city=Bhubaneswar` returned 10 published shows. Eight have `/uploads/<file>` on `mediaUrl`, `mediaUrls`, `imageUrl`, and `coverImageUrl`. Odisha Theatre Showcase and Browser Vendor Show 20261220 have empty image fields. All 20 catalog upload URLs returned HTTP 200 with image/jpeg or image/png. Home upcoming cards and show-detail request `https://dev.bobal.online/uploads/<file>` and those files load. `/category/theatres` HTML has zero `<img>` tags and zero `/uploads/` URLs; cards only print `Experience image` or `Image unavailable`. Root cause class: frontend. Linus owns the listing UI.

Booking create: `CreateBookingDto.attendeeMobile` is `@Matches(/^\\+?[0-9]{10,15}$/)`. Live checkout `attendeeMobile` is `type=tel` required with no maxLength or pattern. API does not require exactly 10 digits and does not reject repeated digits. A 12-digit number matches the current regex. No product code, deploy, or VPS change.

## 2026-12-24T17:47:00+05:30 — Ship Theatres listing photos and checkout mobile validation to DEV

Committed 3e201770fb810907e0d65ba6e9eec24ab575ec2f on feat/public-dev-theaters-images-mobile with the six reviewed files only. Fast-forwarded the worktree onto origin/main b8abc89 first (squad-only commits). Fast-forwarded main and pushed origin main b8abc89..3e20177. Deploy run https://github.com/tradernimble/bobal-online/actions/runs/51582050542 concluded success (gh missing; watched via GitHub API). Live https://dev.bobal.online/category/theatres HTML has 8 <img> tags pointing at https://dev.bobal.online/uploads/<file>; Experience image is gone. Odisha Theatre Showcase and Browser Vendor Show 20261220 still show Image unavailable because catalog media fields are empty. Live checkout chunk /_next/static/chunks/app/checkout/%5BshowId%5D/page-bfe62ff1f8c98334.js contains enter valid number and the 10-digit / repeated-digit check. API attendeeMobile still allows 10-15 digits; no API change. Did not edit product source after review.
