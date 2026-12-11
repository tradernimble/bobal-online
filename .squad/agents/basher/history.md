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
