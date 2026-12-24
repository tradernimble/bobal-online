# Squad Decisions

## Active Decisions

- **Linus customer UI must use Figma MCP:** Customer-facing UI work for Home (`296:444`), Theater details (`296:814`), and Checkout (`296:1198`) must retrieve design context or screenshots with Figma MCP before implementation. Brand placeholders are not visual acceptance if Figma MCP is unavailable.
- **Web brand tokens:** Web UI uses canonical teal (`#014142`), orange (`#fb620f`), yellow, cream, and ink tokens from `@bobal/shared/brand.css`, with short compatibility aliases (`--teal` / `--orange`) retained. Tailwind `@theme` in `apps/web` maps the same tokens for customer UI utilities. (2026-12-05: Linus proposed Figma alignment from prior `#012626` / `#f07842`; Danny accepted.)
- **API implementation conventions:** Monetary values use integer paise; refresh tokens use server-side hashed rotation with short-lived JWT access tokens; Razorpay signatures/webhooks gate confirmation; notification failures are logged without rolling back confirmed bookings.
- **Mobile API integration:** Expo uses the shared `/api/v1` contract, SecureStore token storage, one refresh retry, Razorpay-hosted payment UI, and the shared confirmed-ticket records.
- **APK soft-launch hosting:** Android APK lives at `apps/web/public/downloads/bobal.apk` (in-repo static). Customer footer links trigger a direct download (`/downloads/bobal.apk` + `download`). APK-only for v1 — no Play Store dual-link. Version/checksum in footer deferred. (2026-12-07: user-confirmed; supersedes CDN/`NEXT_PUBLIC_ANDROID_APK_URL` preference in the recorded plan.)
- **APK soft-launch artifact:** Real debug APK delivered at `apps/web/public/downloads/bobal.apk` (`com.bobal.app`, `assembleDebug`, ~119.6 MiB; SHA256 `0CE3BC7907BED3C6DD3F44154D1CD060819802915C72C340B05E81FD858B67A8`). Rebuild needs JDK 17 + Android SDK; set non-localhost `EXPO_PUBLIC_API_URL` before distributed installs. (2026-12-07: Basher.)
- **APK debug JS bundle:** `assembleDebug` sets `debuggableVariants = []` and depends on `expo-asset` ~11.0.5 so the debug APK embeds `assets/index.android.bundle` and launches without Metro. Metro remains available when it is running. (2026-12-11: Basher; Danny APPROVE.)
- **Show cover uploads:** Public cover URLs stay `https://dev.bobal.online/uploads/<file>`. Deploy proxies `location /uploads/` to `http://127.0.0.1:3111` without stripping the prefix, sets `API_ORIGIN=http://127.0.0.1:3111` before the web build, and excludes `apps/api/uploads/` from `rsync --delete`. (2026-12-11: Rusty; Danny APPROVE.)
- **Home event-card carousel:** Upcoming event cards with two or more catalog `mediaUrls` slide every 1 second (`translateX`, 400ms ease-out, loop, pause while the tab is hidden, first photo only under `prefers-reduced-motion`). A single photo stays still. The upcoming strip scrollbar is scoped to `.upcoming-events-scroll`: 6px thumb, `--teal` at 48% opacity, transparent track. (2026-12-11: Linus; Danny APPROVE. Restored locally on `feat/show-cards-admin` as `e99a6c3`; push to main was blocked.)
- **Mobile showtimes:** Customer mobile formats `startsAt`/`endsAt` as the admin wall clock stored on the UTC fields (`getUTC*`), the same way the website does. A missing end shows the start clock only. This overrides the 2026-12-11 device-timezone rule. (2026-12-12: Linus; Danny APPROVE `6a5adce`.)
- **Mobile catalog prices:** Show cards use catalog `startingPricePaise` (paise string; `15000` = ₹150). Divide by 100, drop `.00` for whole rupees, keep paise otherwise, and omit the From line when null. Do not fall back to `startingPrice`, `minPrice`, or ₹0. (2026-12-12: Linus; Danny APPROVE `6a5adce`.)
- **Mobile seat quantity:** Quantity buttons go to 10. `CreateBookingDto` is `@Min(1)` with no max of 4, so the cap is client-only. Inventory checks and server validation are unchanged. (2026-12-11: Linus; Danny APPROVE `753b403`.)
- **Mobile account, type, and back stack:** Account label is the session user's name, then email, then Account. Confirmation leads with the show title. Body text defaults to DM Sans at 14. Top inset comes from safe-area context. Hardware back pops the in-app stack and does not exit except at the root tab shell. (2026-12-11: Linus; Danny APPROVE `753b403`.)
- **Show-detail photo well:** The booking hero reuses `EventCardPhotos`. Two or more catalog `mediaUrls` slide every 1 second; one photo, or an empty gallery that falls back to `imageUrl` / `coverImageUrl` / `mediaUrl` / the placeholder, stays still. The home-card interval and the upcoming-events scrollbar are unchanged. (2026-12-12: Linus; Danny APPROVE.)

### 2026-12-07 — Basher: Android APK soft-launch build

- **From:** Basher (Platform Dev)
- **Status:** accepted
- **Date:** 2026-12-07
- **Task:** Produce `apps/web/public/downloads/bobal.apk` for web footer soft-launch link

#### Outcome

**Real debug APK delivered.**

| Item | Value |
|------|--------|
| Path | `apps/web/public/downloads/bobal.apk` |
| Public URL | `/downloads/bobal.apk` |
| Size | 125,440,128 bytes (~119.6 MiB) |
| SHA256 | `0CE3BC7907BED3C6DD3F44154D1CD060819802915C72C340B05E81FD858B67A8` |
| Package | `com.bobal.app` |
| Variant | debug (`assembleDebug`) |

#### What was found in `apps/mobile`

- Expo SDK ~52 / RN 0.76.9; no `eas.json`
- No pre-existing `android/` until `npx expo prebuild --platform android` (earlier in session)
- Root `.env`: `EXPO_PUBLIC_API_URL=http://localhost:3001/api/v1` (local; no mobile `.env`)
- Added `android.package = com.bobal.app` in `app.json`
- Project `react-native.config.js` overrides Expo autolink `packageImportPath` → `import expo.modules.ExpoModulesPackage`

#### Build approach used

1. `npx expo prebuild --platform android` (native project generated earlier)
2. Exclusive local Gradle: `cd apps/mobile/android && .\gradlew.bat assembleDebug --no-daemon`
3. Env for successful run: `JAVA_HOME=C:\Program Files\jdk-17`, `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk`
4. Copy: `app\build\outputs\apk\debug\app-debug.apk` → `apps/web\public\downloads\bobal.apk`
5. Log: `.squad/scratch/gradle-debug6.log` — **BUILD SUCCESSFUL in 5m 20s**

#### Commands (reproduce)

```powershell
$env:JAVA_HOME = 'C:\Program Files\jdk-17'
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"
# Optional if PackageList wrong-import recurs: $env:EXPO_USE_COMMUNITY_AUTOLINKING = '1'
cd "D:\Projects\Nimble Tech\bobal\apps\mobile"
# only if android/ missing:
# npx expo prebuild --platform android
cd android
.\gradlew.bat assembleDebug --no-daemon
Copy-Item "app\build\outputs\apk\debug\app-debug.apk" "..\..\web\public\downloads\bobal.apk" -Force
```

#### Env vars needed

| Var | Required | Notes |
|-----|----------|--------|
| `JAVA_HOME` | Yes | JDK **17+** (system default JDK 8 fails Gradle 8.10) |
| `ANDROID_HOME` / `ANDROID_SDK_ROOT` | Yes | e.g. `%LOCALAPPDATA%\Android\Sdk` |
| `EXPO_PUBLIC_API_URL` | For distributed APK | Currently localhost in root `.env` — set production/staging before soft-launch installers |
| `EXPO_USE_COMMUNITY_AUTOLINKING` | Optional | `1` helps when Expo autolink emits `expo.core.ExpoModulesPackage` |

#### User must do if APK missing later

1. Ensure JDK 17 + Android SDK env as above
2. Rebuild with commands above
3. Re-copy to `apps/web/public/downloads/bobal.apk`
4. Point `EXPO_PUBLIC_API_URL` at the real API before shipping installs

#### Explicit non-actions

- No EAS cloud publish
- No Play Store
- No `apps/web/src/` changes (Linus owns UI footer wiring)
- No secrets/keystores committed (debug APK only)

#### Blockers cleared this session

- JDK 8 via stale `JAVA_HOME` → use JDK 17
- Missing `android.package` → set `com.bobal.app`
- Wrong `ExpoModulesPackage` import (`expo.core` vs `expo.modules`) → project `react-native.config.js` override

### 2026-12-07 — Danny: APK footer link — review (APPROVE)

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-07
- **Author under review:** Linus (Frontend Dev)
- **Artifact:** APK download link in web footer (soft-launch)
- **On REJECT would revise:** N/A — APPROVE
- **Aligns with:** 2026-12-07 APK hosting decision (static `/downloads/bobal.apk`)

#### Verdict

**APPROVE.** Linus’s slice meets all stated requirements and recorded decisions. Additive APK-only download links are present in `SiteFooter` and the category inline footer; no Play Store link; no redesign; no unrelated scope. Pre-existing `qrcode` typecheck failure is unrelated and untouched.

#### Checklist vs requirements

| # | Requirement / decision | Result | Evidence |
|---|------------------------|--------|----------|
| 1 | Footer link downloads APK from `/downloads/bobal.apk` with `download` | PASS | `site-chrome.tsx` `SiteFooter`: `<a className={footerLinkClass} href="/downloads/bobal.apk" download>` |
| 2 | APK-only — no Play Store link | PASS | Repo search under `apps/web/src` finds only the two APK download anchors; no `play.google` / Play Store references |
| 3 | Additive only — no footer redesign | PASS | Diff is +3 lines in Book Events column + one `<a>` appended in category footer; columns/layout/styles unchanged |
| 4 | Category page inline footer in same slice | PASS | `category/[category]/page.tsx` footer includes same `/downloads/bobal.apk` link |
| 5 | Reuse existing footer styles / brand tokens (teal, yellow hover) | PASS | `SiteFooter` uses existing `footerLinkClass` (`hover:text-[#ffc000]`) inside `bg-bobal-teal` footer |
| 6 | Version/checksum in footer not required for v1 | PASS | Neither present (correct deferral) |
| D1 | Hosting decision: static path `/downloads/bobal.apk`, direct download, public soft-launch | PASS | Href matches decision; link rendered unconditionally |
| D2 | No new type errors from this change | PASS | `ticket-qr.tsx` / `qrcode` unchanged (0-line diff); only claimed typecheck failure is pre-existing |

#### Verification steps run

1. Read inbox decisions: `danny-apk-hosting-decision.md`, `linus-apk-footer-link.md`.
2. Independently read `apps/web/src/components/site-chrome.tsx` (`SiteFooter` Book Events column).
3. Independently read `apps/web/src/app/category/[category]/page.tsx` inline `<footer>`.
4. Grepped `apps/web/src` for Play Store / APK patterns — only the two intended download links.
5. Inspected `git diff` for both files — additive-only deltas.
6. Confirmed `ticket-qr.tsx` has no working-tree diff (pre-existing `qrcode` import only).

#### Advisories (non-blocking)

1. **Category footer styling:** the category inline footer uses a small inline `style` rather than shared tokens. Acceptable for this pre-existing minimal footer; if/when that footer is brought onto brand chrome, migrate the APK link to shared classes.
2. **Label glyph:** `SiteFooter` prefixes the label with `↓`; decision sample text was plain “Download Android App”. Harmless; keep or drop for copy consistency later.
3. **APK binary:** presence of `apps/web/public/downloads/bobal.apk` is Basher’s track and is **out of scope** for this UI approval (per review brief).

#### Revision owner

N/A — APPROVE. No revision required.

### 2026-12-07 — Linus: APK footer download link

- **From:** Linus (Frontend Dev)
- **Status:** accepted
- **Date:** 2026-12-07
- **Task:** Add "Download Android App" link to web footer (APK at `/downloads/bobal.apk`)
- **Aligns with:** 2026-12-07 APK hosting decision; Danny APPROVE same date

#### What was added

##### 1. `apps/web/src/components/site-chrome.tsx` — `SiteFooter`

Added a download link at the bottom of the **Book Events** column (4th column), after the category links:

```tsx
<a className={footerLinkClass} href="/downloads/bobal.apk" download>
  ↓ Download Android App
</a>
```

- Uses existing `footerLinkClass` (`block text-[20px] font-medium leading-[50px] tracking-[0.6px] hover:text-[#ffc000] text-white`) — no new styles or palette entries.
- `download` attribute triggers browser file download.
- No Play Store link. No footer redesign. Additive only.

##### 2. `apps/web/src/app/category/[category]/page.tsx` — inline category footer

Added same link as a third element in the existing `<footer>` near line 92:

```tsx
<a href="/downloads/bobal.apk" download style={{ fontSize: 12, marginLeft: 16 }}>Download Android App</a>
```

- Subtle sizing (12px) with `marginLeft: 16` to space from existing elements.
- No class changes needed; kept inline style to match minimal-additive intent.

#### APK path

`/downloads/bobal.apk` — served from `apps/web/public/downloads/bobal.apk` (Basher's responsibility per squad decision).

#### Typecheck result

`pnpm --filter @bobal/web typecheck` — **exit 2**, but the only error is a pre-existing `Cannot find module 'qrcode'` in `ticket-qr.tsx` (unrelated to this change). No new type errors introduced.

#### Explicit exclusions honoured

- Did not touch `apps/mobile`.
- No `/download` marketing page created.
- No Play Store badge or link.
- No footer layout or column changes.

### 2026-12-07 — Coordinator/Danny: APK hosting — user decision

- **From:** Coordinator (user-confirmed)
- **Status:** accepted
- **Date:** 2026-12-07
- **Supersedes (hosting preference only):** recorded plan’s CDN / `NEXT_PUBLIC_ANDROID_APK_URL` primary recommendation — APK is in-repo under `public/downloads/` for this soft-launch

#### Decision

User explicitly confirmed: **APK lives in the web project's static/public directory** and the footer link triggers a direct download. This overrides the Danny planning advisory to avoid committing APKs to `public/` for this soft-launch phase.

##### Specifics

- **Hosting:** `apps/web/public/downloads/bobal.apk` (stable filename, in-repo)
- **Play Store:** NOT ready — APK-only for now; no dual Play Store link in v1
- **Build:** from this repo (`apps/mobile`) via Expo/EAS or debug build
- **Footer link:** triggers browser APK download (`<a href="/downloads/bobal.apk" download>`)
- **Soft-launch scope:** public (no invite-only gate required)
- **Version/checksum in footer:** deferred to v1+ (not required for v1)
- **Category page footer:** include in same slice (additive)

#### Why

User wants a simple, direct "download the APK from the site" experience before Play Store is ready. The in-project static path is the simplest stable URL for a soft-launch.

#### Notes for Linus

Wire `SiteFooter` and category page inline footer with `<a href="/downloads/bobal.apk" download>Download Android App</a>`. Render link unconditionally (APK presence is Basher's concern). Use existing `footerLinkClass` / yellow accent for consistency.

#### Notes for Basher

Build signed or debug APK from `apps/mobile`. Drop output at `apps/web/public/downloads/bobal.apk`. Document exact build command in `apps/mobile/README.md` or inline note. If EAS credentials block a real build in this session, create the directory + placeholder README and report exactly what the user must run.

### 2026-12-07 — Danny: APK footer download — recorded plan

- **From:** Danny (Lead / Architect)
- **Status:** recorded plan (proposed at write time; user hosting decision supersedes CDN preference)
- **Date:** 2026-12-07
- **Scope:** Plan recorded for history — soft-launch hosting decision above overrides “do not commit APK to `public/`” / env-URL primary recommendation
- **squad_state MCP:** unavailable this session; direct inbox write was the accepted fallback

#### Constraining team decisions

- **Mobile API integration:** Expo uses shared `/api/v1`, SecureStore, refresh retry, Razorpay-hosted pay — release APK must target a reachable production/staging API (`EXPO_PUBLIC_API_URL`), not emulator `10.0.2.2`.
- **Linus customer UI + Figma MCP:** Footer is customer-facing chrome (Home / Theater / Checkout use `SiteFooter`). Linus must check Figma for any “Get the app” treatment; if none exists, ship a **minimal additive** link (no footer redesign) and note Figma gap.
- **Web brand tokens:** Teal/orange/cream/ink from `@bobal/shared/brand.css` — footer already uses `bg-bobal-teal` + yellow hover; link styling should reuse existing `footerLinkClass` / yellow accent, not invent a new palette.

#### Summary recommendation (superseded on hosting)

Original primary recommendation: produce a signed Android APK via **EAS Build**, host at a **stable HTTPS URL** (CDN/object storage), wire footer via **`NEXT_PUBLIC_ANDROID_APK_URL`**, and avoid committing the APK into `apps/web/public/` long-term.

**Superseded for soft-launch:** user accepted **option B** — commit APK under `apps/web/public/downloads/bobal.apk` and use a same-origin direct download link. See hosting decision entry above. EAS/CDN remains a plausible later migration if binary size or update cadence becomes a problem.

#### Findings

##### Mobile / APK location

| Item | Result |
|------|--------|
| Path | `apps/mobile` (`@bobal/mobile` v0.1.0) |
| Stack | Expo `~52`, RN `0.76.9`, SecureStore, Razorpay |
| `eas.json` | **Missing** (at plan time) |
| Native `android/` | **Missing** (no prebuild committed) |
| Scripts | `expo start` / `--android` / `--ios` / `typecheck` only — **no APK build** |
| `app.json` | name/slug/version `0.1.0`; **no** `android.package`, icons, or signing config |
| `dist/` | Expo export metadata + Hermes JS bundle — **not an APK** |
| Repo `*.apk` (shallow) | **None** under bobal (at plan time) |
| Secondary workspace `whatsapp-business-jaspers-market` | **No** `.apk`/`.aab` — unrelated WhatsApp sample |
| Env | `EXPO_PUBLIC_API_URL` documented in root README; web `.env.example` has no APK URL |

##### Current footer (at plan time)

- **Canonical:** `SiteFooter` in `apps/web/src/components/site-chrome.tsx` — Home, show detail, checkout
- **Category listing:** separate minimal legacy footer — not `SiteFooter`
- **No** existing download / APK / Play Store link (at plan time)

#### Alternatives / trade-offs (as planned)

| Option | Pros | Cons / trade-off |
|--------|------|------------------|
| **A. EAS + CDN/env URL** | Clean CI, signed builds, env-per-env | Needs Expo/EAS account, signing keys, hosting bucket |
| **B. Commit APK under `apps/web/public/downloads/`** | Fastest for a one-off demo | Binary in git; Next deploy size; no signing/update story |
| **C. GitHub Releases asset URL** | Free, versioned, checksums easy | URL changes per release unless “latest” pattern; private repo = auth wall |
| **D. Raw EAS artifact URL only** | No extra host | URLs often ephemeral / auth-gated |
| **E. Play Store link instead/later** | Trust + updates + no sideload warnings | Needs Play listing; prefer as follow-up |

Soft-launch chose **B**.

#### UX / copy proposal (still useful)

- **Placement:** Fourth column under **Book Events**, after category links (shipped).
- **Label:** Android-only download wording.
- **Version/checksum:** deferred for v1 per hosting decision.
- **iOS:** No link yet.
- **Figma:** Additive only; no footer redesign.

#### Security / trust notes

- Serve APK over **HTTPS** only; never HTTP.
- Prefer release-signed APK when credentials allow; expect Play Protect / unknown-sources warnings on sideload.
- Play Store remains the long-term trust path.
- Do not put signing keystores in the repo.

#### Out of scope (plan)

- iOS / TestFlight
- Redesigning footer without Figma design context
- Committing keystores or production secrets

### 2026-12-07 — Coordinator: thin catalog UI — live-only (option A)

- **From:** Coordinator (user-confirmed)
- **Status:** accepted
- **Date:** 2026-12-07

#### Decision

When the public catalog is thin, customer UI MUST prefer **live catalog truth** over Figma denseness:

- **Home Upcoming side cards:** render live shows only; do **not** pad with static fake titles/links (e.g. Annapunna/Ramleela).
- **Show-detail Elsewhere:** render related live shows only; do **not** pad with Figma static cards.

Empty slots / shorter grids are acceptable. Decorative non-clickable chrome is out of scope (rejected option C for now).

#### Why

Aligns with P3 Home Elsewhere (already live-only), OpenSpec empty-without-error discovery semantics, and user confirmation of advisory plan option **A**.

#### Out of scope

OpenSpec must document API/discovery contracts only — not this UI padding policy (tracked here as a team decision).

### 2026-12-07 — Basher: OpenSpec doc sync (advisory #1)

- **From:** Basher (Platform Dev)
- **Status:** accepted
- **Date:** 2026-12-07
- **Task:** Sync main OpenSpec specs to shipped P2/P3 catalog behavior (doc-only)

#### Summary

No active OpenSpec change existed (`openspec list` empty). Edited main specs directly; no product code changes.

##### Updated

- `openspec/specs/catalog-discovery/spec.md`
  - Public list enrichment: `startingPricePaise` (min active ticket paise, null if none) + active `showtimes` (`startsAt`/`endsAt`, no nested `ticketTypes` on list)
  - Discovery gate: `published` **and** `venue.active` (inactive venue → omit from list / not-found on detail)
- `openspec/specs/admin-catalog/spec.md`
  - Soft-deactivate via PATCH `active` on venue / showtime / ticket-type (prefer over hard DELETE; no admin DELETE routes for those resources)

##### Explicitly out of scope

UI padding / live-only Home policy — team decision only; not encoded in OpenSpec.

#### Validation

`openspec validate --specs` — 7 passed, 0 failed.

### 2026-12-07 — Linus: Live-only catalog UI

- **From:** Linus (Frontend Dev)
- **Status:** accepted
- **Date:** 2026-12-07
- **Task:** Option A — Live-only; remove static pads; prefer catalog truth

#### Decisions

##### No static show pads

User chose **option A — Live-only**. Catalog surfaces must not invent titles or destinations.

1. **Home Upcoming sides** (`apps/web/src/app/page.tsx`): Annapunna/Ramleela static side fill removed. Side slots render only when live catalog shows exist (`shows.slice(1, 3)`); empty grid cells are OK.
2. **Show-detail Elsewhere** (`apps/web/src/app/shows/[showId]/page.tsx`): Figma static Elsewhere pad removed. Grid uses related live shows only (≤4); short or empty grid is OK (existing empty copy retained).

Category marketing tiles and missing-*image* asset fallbacks for real shows are unchanged.

#### Why

Fake titles/links mislead users when the catalog has fewer than three/four shows. Prefer honest empty gaps over placeholder events.

#### Verify

`pnpm --filter @bobal/web typecheck` — passed.

### 2026-12-07 — Danny: Live-only catalog UI review (APPROVE)

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-07
- **Author under review:** Linus
- **Artifact:** Option A live-only catalog UI (`apps/web/src/app/page.tsx`, `apps/web/src/app/shows/[showId]/page.tsx`)
- **On REJECT would revise:** Rusty (not applicable — APPROVE)
- **Aligns with:** 2026-12-07 team decision — thin catalog UI live-only (option A)

#### Verdict

**APPROVE**

#### Checklist (verified independently)

| # | Requirement | Result |
|---|-------------|--------|
| 1 | Home Upcoming sides: live shows only; no static Annapunna/Ramleela fake titles/links; empty gaps OK | Pass — `sideShows = shows.slice(1, 3)`; missing slots render `aria-hidden` placeholders; no fake titles/hrefs |
| 2 | Show-detail Elsewhere: related live shows only; no Figma static pad; short/empty OK | Pass — `elsewhereCards = relatedCards` (filter self, ≤4); empty copy when none; no Bakshi/Lagoon/Konark pad |
| 3 | No redesign / admin scope creep | Pass — customer Home + show-detail only; layout/chrome retained; admin untouched |
| 4 | Align with option A team decision | Pass — live catalog truth over Figma denseness; empty gaps acceptable |

#### Verification

- Read: `page.tsx`, `shows/[showId]/page.tsx`, inbox `linus-live-only-catalog-ui.md`, `.squad/decisions.md` option A entry
- Grep: no remaining static show-title pads in `apps/web/src` (Konark only as city name in chrome)
- `pnpm --filter @bobal/web typecheck`: **exit 0**

#### Decision on Linus inbox

**Accept** — merge Linus’s live-only note into `decisions.md` (Scribe). Supersedes prior P3 Home advisory that sides may pad with Annapunna/Ramleela and show-detail Elsewhere may pad with Figma static cards.

#### Advisories (non-blocking)

- Home side cards still use `/figma/upcoming-annapunna.png` / `upcoming-ramleela.png` as **missing-image** fallbacks for real live shows — asset paths only, not fake titles/links; OK under option A / Linus note.
- Prior Danny P3 advisory (show-detail static pad) is closed by this change.

### 2026-12-06 — Basher: P3 catalog list payload enrichment

- **From:** Basher (Platform Dev)
- **Status:** accepted
- **Date:** 2026-12-06
- **Task:** P3 public `GET /catalog/shows` list enrichment (starting price + showtimes)

#### Decisions

##### List + detail shared fields

Public catalog show objects now carry:

| Field | Meaning |
|-------|---------|
| `startingPricePaise` | Min **active** ticket `pricePaise` across **active** showtimes for that show; `null` when none (bigint string, same convention as ticket `pricePaise`) |
| `showtimes` | **Active-only**, ordered by `startsAt` ASC |

`GET /catalog/shows` (list) returns showtimes **without** nested `ticketTypes` (price is on `startingPricePaise`; tickets still on detail).

`GET /catalog/shows/:id` (detail) keeps nested `ticketTypes` per showtime and now also exposes `startingPricePaise` so list/detail share one top-level shape for price + window.

##### Filters unchanged (no P0–P2 regression)

List and detail still require:

1. `show.published = true`
2. `venue.active = true`

##### Performance

List enrichment batch-loads showtimes (`In(showIds)`) then tickets (`In(showtimeIds)`) — two queries total, not N+1 per show.

#### Notes for Linus (Home)

- Prefer `formatPaise(show.startingPricePaise)` for “from” price; treat `null` as no price / fallback copy.
- Home date: `show.showtimes?.[0]?.startsAt` (and `endsAt` when present) — already matches current Home helper shape.
- Do **not** expect nested `ticketTypes` on list rows; fetch detail when booking inventory is needed.
- Legacy client fields (`startingPrice` / rupee `price`) are **not** added by the API; migrate Home off those when wiring P3 UI.

#### Why

OpenSpec catalog-discovery wants starting price + showtime window on discovery surfaces; list consumers (Home) need that without N+1 detail fetches.

### 2026-12-06 — Linus: P3 Home live catalog + catalog client errors

- **From:** Linus (Frontend Dev)
- **Status:** accepted
- **Date:** 2026-12-06
- **Task:** P3 customer catalog wiring (Home hybrid → live; surface API errors)

#### Decisions

##### Catalog client no longer swallows failures

`getCatalogShows` / `getCatalogCities` now **throw** on API/network failure (empty successful responses stay `[]`).

`getCatalogShow` returns `null` only for **404**; other failures throw.

Helper: `catalogLoadErrorMessage(error)` for page copy.

##### Home uses live list enrichment

Upcoming center = `shows[0]`; side cards = `shows[1..2]` (static Annapunna/Ramleela only to fill empty side slots when featured exists); Elsewhere = `shows[3..6]` live-only (no static filler grid).

Price: `formatPaise(startingPricePaise)`; date/window: `showtimes[0].startsAt`.

Empty city / empty search → empty UI (no error). Load failure → visible alert distinct from empty.

##### Pages updated for error vs empty

Home, category listing, show detail, checkout distinguish catalog errors from empty/not-found. Admin untouched.

#### Why

Aligns with OpenSpec empty-city (empty list without error) while making network/API failures visible, and consumes Basher’s P3 `startingPricePaise` + active `showtimes` on discovery surfaces.

### 2026-12-06 — Danny: P3 UI review — Linus Home + catalog client errors (APPROVE)

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-06
- **Author under review:** Linus
- **Artifact:** P3 Home live catalog + catalog client errors (`apps/web/src/lib/api.ts`, `apps/web/src/app/page.tsx`, category/show/checkout callers)
- **On REJECT would revise:** Rusty (not applicable — APPROVE)

#### Verdict

**APPROVE**

#### Checklist (verified independently)

| # | Requirement | Result |
|---|-------------|--------|
| 1 | Home Upcoming/Elsewhere prefer live catalog in existing layout; `startingPricePaise` + `showtimes[0]` | Pass — featured/sides/elsewhere from list; price via `formatPaise(startingPricePaise)`; date via `showtimes[0].startsAt`; layout retained (side Annapunna/Ramleela fillers only when featured exists; Elsewhere live-only) |
| 2 | Catalog client must not swallow failures into `[]`; distinguish API error vs empty | Pass — removed try/catch swallow on `getCatalogShows` / `getCatalogCities`; `getCatalogShow` null only on 404; pages surface `catalogError` / `role="alert"` vs empty copy |
| 3 | No admin regression; no unrelated scope | Pass — admin uses `apiRequest("admin/shows")`, not catalog helpers; P3 callers are Home/category/show/checkout only |
| 4 | OpenSpec empty city → empty without error; network/API failure visible | Pass — empty/`[]` → empty UI; throw → visible alert; matches catalog-discovery “Empty city results” |

#### Verification

- Read: `api.ts`, `page.tsx`, `category/[category]/page.tsx`, `shows/[showId]/page.tsx`, `checkout/[showId]/page.tsx`, inbox `linus-p3-home-catalog-errors.md`
- Admin cross-check: `admin-catalog.tsx` does not call `getCatalogShows` / `getCatalogCities`
- `npx tsc --noEmit -p apps/web/tsconfig.json`: **exit 0**

#### Decision on Linus inbox

**Accept** — merge Linus’s P3 note into `decisions.md` (Scribe).

#### Advisories (non-blocking)

- Home `Promise.all(shows, cities)` treats a cities-only failure as full catalog error (shows discarded). Show detail already uses `Promise.allSettled`; optional later hardening.
- Show detail Elsewhere still pads with static Figma cards when related list is empty (not on error). Home Elsewhere correctly stays live-only.

### 2026-12-06 — Basher: P2 admin write DTOs + soft-deactivate + discovery venue.active

- **From:** Basher (Platform Dev)
- **Status:** accepted
- **Date:** 2026-12-06
- **Task:** P2 API / discovery backend (admin DTOs, soft-deactivate, catalog venue.active)

#### Decisions

##### Admin write DTOs (class-validator)

`POST`/`PATCH` admin catalog bodies use dedicated DTOs (not `Partial<Entity>`). Global `ValidationPipe` (`whitelist` + `transform`) enforces:

| Resource | Required on create | Notable fields |
|----------|--------------------|----------------|
| Venue | `name`, `cityId` (uuid) | `address?`, `active?` |
| Show | `title`, `category` (enum), `venueId` (uuid) | `description?`, **`mediaUrl?`** (not `imageUrl`), `published?` |
| Showtime | `showId` (uuid), `startsAt` (ISO) | **`endsAt?`** optional ISO, `active?` |
| Ticket type | `showtimeId`, `name`, `pricePaise` (int ≥0), `inventory` (int ≥0) | `active?`; `pricePaise` stored as bigint string |
| City | `name`, `slug` | upsert-by-slug on create unchanged; `active?` |
| Fee settings | — | `platformFeePaise?` / `gstBasisPoints?` int ≥0; single active row |

Publish completeness gate unchanged: `published: true` still requires ≥1 active showtime + ≥1 active ticket with `inventory > 0`.

##### Soft-deactivate contract (no hard DELETE)

Prefer soft-deactivate. There are **no** admin `DELETE` routes for venue / showtime / ticket-type.

| Action | Method | Body |
|--------|--------|------|
| Deactivate | `PATCH /admin/venues/:id` | `{ "active": false }` |
| Reactivate | `PATCH /admin/venues/:id` | `{ "active": true }` |
| Deactivate showtime | `PATCH /admin/showtimes/:id` | `{ "active": false }` |
| Deactivate ticket type | `PATCH /admin/ticket-types/:id` | `{ "active": false }` |

PATCH merges onto the existing row (partial update safe). Inactive showtimes/ticket types already fail the publish gate and public catalog ticket filters.

##### Discovery: `venue.active`

`CatalogService.shows` and `CatalogService.show` (public detail) require:

1. `show.published = true`
2. **`venue.active = true`**

Shows at inactive venues are omitted from list; detail returns **404** (`Published show not found`) — same as unpublished.

#### Notes for Linus (admin UI)

- Wire create/update forms to DTO field names: **`mediaUrl`** (not `imageUrl`); showtime **`endsAt`** may be omitted/null.
- “Remove” venue / showtime / ticket type in edit UI → `PATCH … { active: false }`, not DELETE.
- Admin `GET /admin/shows` still returns inactive children (ops can reactivate); public catalog does not.
- Category enum values: `theatres` \| `movies` \| `eco-retreats` \| `resorts` \| `water`.
- Ticket `pricePaise` / fee amounts: integer paise; GST: basis points (1800 = 18%).

#### Notes for Rusty

- Public catalog clients treating detail 404 for inactive venue is intentional (same as unpublished).
- No booking/payment contract change in this slice.

#### Why

Closes P2 API slice: validated admin writes, soft-deactivate as remove contract, and inactive venues hidden from customer discovery without regressing P0/P1 publish gate, cities, fees, or bookings+payment.

### 2026-12-06 — Danny: P2 API review — Basher admin DTOs + soft-deactivate + discovery (APPROVE)

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-06
- **Author under review:** Basher
- **Artifact:** P2 API / discovery backend (`admin/dto`, AdminService write paths, CatalogService `venue.active`)

#### Verdict

**APPROVE**

#### Checklist (verified independently)

| # | Requirement | Result |
|---|-------------|--------|
| 1 | Admin write DTOs + validation (not bare Partial entity) | Pass — `apps/api/src/admin/dto/*`; controller typed to Create/Update DTOs; global ValidationPipe whitelist+transform |
| 2 | Soft-deactivate via `active` on venue/showtime/ticket-type | Pass — PATCH merge paths; no admin `@Delete` routes |
| 3 | Wire `venue.active` into public catalog list + detail | Pass — `CatalogService.shows` / `show` both require `venue.active = true`; detail 404 |
| 4 | No P0/P1 regression | Pass — publish gate, cities upsert, fees, bookings payment+confirmation still present + tested |
| 5 | Align OpenSpec admin-catalog / catalog-discovery; integer paise | Pass — code satisfies existing SHALLs; `pricePaise` / fee fields integer paise |

#### Verification run

- `pnpm` API tests: **35/35 passed**
- `tsc --noEmit`: **exit 0**
- Inbox present: `.squad/decisions/inbox/basher-p2-admin-dto-discovery.md`

#### Decision on Basher inbox

**Accept** — merge Basher’s P2 contract note into `decisions.md` (Scribe).

#### Advisories (non-blocking)

- Main OpenSpec specs do not yet *document* soft-deactivate or `venue.active` discovery filter; optional sync later.
- `updateTicketType` missing-row uses `BadRequestException` vs `NotFoundException` elsewhere.
- Admin UI still maps form `imageUrl` → API `mediaUrl` (Linus P2 polish, out of this slice).

### 2026-12-06 — Linus: P2 admin soft-deactivate UX + mediaUrl/endsAt/role gate

- **From:** Linus (Frontend Dev)
- **Status:** accepted
- **Date:** 2026-12-06
- **Task:** P2 admin UI — soft-deactivate, DTO field polish, client admin role check
- **Depends on:** Basher P2 API (Danny-APPROVED) — `PATCH … { active }`, `mediaUrl`, optional `endsAt`

#### Decisions

##### Soft-deactivate in edit UI

- Persisted venue / showtime / ticket-type “remove” actions call `PATCH … { active: false }` (no DELETE).
- Inactive showtimes and ticket types remain visible in the edit form with **Reactivate** (`PATCH … { active: true }`).
- Venue deactivate/reactivate control on edit show; list cards show venue active vs inactive.
- Unsaved draft rows still drop from local state only (no API call).

##### Form ↔ API field mapping

- Image URL input `name="mediaUrl"`; read/write `mediaUrl` (legacy `imageUrl` only as fallback read).
- Showtime drafts capture optional `endsAt` (datetime-local → ISO, or `null` when cleared).
- Save payloads include `active` for showtimes/ticket types so save does not silently re-activate deactivated children.

##### Client admin role gate

- Admin catalog treats a session as admin only when `session.user.role === "admin"` (`isAdminSession` in `apps/web/src/lib/api.ts`).
- Non-admin signed-in users see a clear error (role shown when present) and cannot load admin tabs.

##### Unchanged (P1)

- Shows / Cities / Fees / Bookings tabs retained.
- Publish pre-check still client-side before `published: true`; no public-catalog fallback for admin loads.

#### Why

Align admin UX with Danny-approved soft-deactivate contract and DTO names without regressing P1 ops tabs.

### 2026-12-06 — Danny: P2 UI review — Linus admin soft-deactivate UX (APPROVE)

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-06
- **Author under review:** Linus
- **Artifact:** P2 admin UI (`admin-catalog.tsx`, `api.ts` role gate / DTO types, inactive CSS)
- **On REJECT would revise:** Rusty (not applicable — APPROVE)

#### Verdict

**APPROVE**

#### Checklist (verified independently)

| # | Requirement | Result |
|---|-------------|--------|
| 1 | Soft-deactivate UX for venue/showtime/ticket via PATCH `active` | Pass — `setResourceActive` + venue toggle / showtime+ticket deactivate+reactivate |
| 2 | Remove persisted showtime/ticket → deactivate (not silent local-only drop) | Pass — `id` present → PATCH `active: false`, row stays visible; drafts only drop locally |
| 3 | `mediaUrl` mapping, `endsAt` on showtimes, client admin role check | Pass — form `name="mediaUrl"`; optional `endsAt`→ISO/`null`; `isAdminSession` (`role === "admin"`) gates load + UI |
| 4 | No P1 regression; no P3 scope creep | Pass — Shows/Cities/Fees/Bookings + publish pre-check retained; no P3 surface |

#### Verification

- Read: `apps/web/src/components/admin-catalog.tsx`, `apps/web/src/lib/api.ts`, inbox `linus-p2-admin-soft-deactivate-ux.md`
- Cross-check: admin GET shows returns inactive children (no `active` filter); `UserRole.ADMIN = "admin"` matches client gate
- `pnpm --filter web typecheck`: **exit 0**

#### Decision on Linus inbox

**Accept** — merge Linus’s P2 UI note into `decisions.md` (Scribe).

#### Advisories (non-blocking)

- Soft-deactivating the last active showtime succeeds immediately, but **Save** then errors until another active slot exists — acceptable; consider a clearer banner later.
- Client role gate is UX-only; API `RolesGuard` remains the real authorization boundary.
- After deactivate, `editing` is not re-hydrated from `loadShows` (local draft is patched); re-open Edit to refresh from server.

### 2026-12-05 — Rusty: P1 admin bookings include payment + confirmation status

- **From:** Rusty (Full-Stack Dev)
- **Status:** accepted
- **Date:** 2026-12-05
- **Task:** P1 admin-catalog — OpenSpec “View bookings for operations”
- **Supersedes (payment omission only):** Basher P1 note deferred payment onto a separate entity; Danny REJECTED that gap. Basher is locked out of revising that artifact. This note is the revision owner’s OpenSpec-aligned shape. Leave `basher-p1-admin-api.md` as rejected history.

#### Requirement (OpenSpec `admin-catalog`)

Admins MUST list bookings for a show or date range **with payment and confirmation status**.

Omitting payment from the admin bookings response is **not OK**.

#### Response shape (both endpoints)

`GET /admin/bookings` and `GET /admin/shows/:showId/bookings` share one service path (`AdminService.listBookings`).

```json
{
  "meta": {
    "dateFilterField": "createdAt",
    "from": null,
    "to": null
  },
  "bookings": [
    {
      "id": "…",
      "status": "confirmed",
      "confirmationStatus": "confirmed",
      "attendeeName": "…",
      "attendeeMobile": "…",
      "attendeeEmail": null,
      "quantity": 2,
      "ticketTotalPaise": "10000",
      "platformFeePaise": 4900,
      "gstPaise": 882,
      "totalPaise": "15782",
      "ticketReference": "…",
      "showtime": { },
      "ticketType": { },
      "user": { },
      "payment": {
        "id": "…",
        "status": "captured",
        "amountPaise": "15782",
        "providerOrderId": "order_…",
        "providerPaymentId": "pay_…"
      }
    }
  ]
}
```

##### Field semantics

| Field | Meaning |
|-------|---------|
| `status` | Booking lifecycle / confirmation status (`pending_payment` \| `confirmed` \| `cancelled` \| `expired` \| `failed`) — unchanged entity field |
| `confirmationStatus` | Explicit alias of `status` for ops/UI clarity (same enum value) |
| `payment` | Ops summary from `payments` joined on `payment.booking_id = booking.id`, or **`null`** when no payment row exists yet |
| `payment.status` | Payment entity status (`created` \| `authorized` \| `captured` \| `failed`) |
| `payment.amountPaise` / provider ids | Included for ops when a payment row exists; signature is **not** exposed |

##### Join rule

- `leftJoinAndMapOne` of `Payment` by `bookingId`
- Bookings with no payment → `payment: null` (and no fabricated payment status)

##### Unchanged (out of this revision)

- Publish completeness gate, cities upsert-by-slug, fee settings paise/basis-points — not rebuilt here
- Date filter remains `booking.createdAt` via optional `from` / `to`
- Admin React UI deferred until after API re-APPROVE

#### Why

Closes Danny REJECT of Basher P1 against OpenSpec admin-catalog: listing bookings without payment status fails the SHALL.

### 2026-12-05 — Linus: P1 admin UI slice

- **From:** Linus (Frontend Dev)
- **Status:** accepted
- **Date:** 2026-12-05
- **Task:** P1 admin-catalog UI (multi showtimes/tickets, cities, fees, bookings ops)

#### Decisions

##### Admin page sections

`AdminCatalog` uses an in-page tab strip: **Shows | Cities | Fees | Bookings**. Functional ops UX only — not a Figma customer rebuild.

##### Multi showtimes + ticket types

Create/edit show form holds a draft list of showtimes, each with one or more ticket types. Saves via existing `POST/PATCH admin/showtimes` and `admin/ticket-types` (no contract change). Empty start-time rows are skipped on save.

##### Cities & fees

- Cities: `GET/POST/PATCH admin/cities` (JWT). Show form city select uses admin cities (active preferred), not public catalog fallback alone.
- Fees: `GET` + `PUT admin/fee-settings`. UI labels paise + GST basis points explicitly.

##### Bookings ops

Parses `{ meta, bookings }` from `GET admin/bookings` / `admin/shows/:showId/bookings` with optional `from`/`to` (maps date inputs to ISO on `createdAt`). Table shows `confirmationStatus` and `payment` (object or “none” when null). Does not treat the response as a bare array (helper still guards older shapes).

##### Publish + auth UX

- Client pre-checks publish readiness (≥1 showtime + ticket inventory &gt; 0) and surfaces API 400 messages on gate failure.
- `GET admin/shows` failure no longer falls back to public `catalog/shows`; error is shown instead.

#### Why

Closes remaining P1 admin UI against Danny-APPROVED API (Basher + Rusty bookings payment revision).

### 2026-12-05 — Basher: Admin user provisioning via seed

- **From:** Basher (Platform Dev)
- **Status:** accepted
- **Task:** P0 — Admin user provisioning

#### Decision

Seed is the sole path to an ADMIN operator for local/shared-dev QA.

- `pnpm db:seed` upserts a `users` row by `SEED_ADMIN_EMAIL` with `UserRole.ADMIN`.
- Password hashed with bcrypt cost **12** (same as `AuthService.register`).
- Credentials come from env (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_MOBILE`, `SEED_ADMIN_NAME`) with local-dev defaults documented only in `.env.example` / README — not production secrets.
- Public `POST /auth/register` remains `UserRole.CUSTOMER` only; no register-as-admin.

#### Why

`/admin/*` is gated by JwtAuthGuard + RolesGuard requiring `ADMIN`. Catalog seed previously left zero admins, forcing manual DB role hacks.

#### Out of scope

P1 admin catalog/ops features; any public promotion to ADMIN.

### 2026-12-05 — Basher: WhatsApp Cloud API env configured

- **From:** Basher (Platform Dev)
- **Status:** recorded
- **Outcome:** configured + verified (send path live; Meta rejected recipient)

#### What shipped

- Wrote live Cloud API credentials into root `.env` only (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID=1491316087400495`, `WHATSAPP_TEMPLATE_NAME=bobalticketqr`, `WHATSAPP_TEMPLATE_LOCALE=en`). No commit.
- Confirmed `notifications.service.ts` already POSTs Graph `v21.0/{phoneId}/messages` with body params: show title, venue name, startsAt ISO, ticketReference.
- Restarted API (`node apps/api/dist/main.js`) so process.env picked up new vars (prior listener on :3001 was stale).

#### Live verification

- Triggered `POST /api/v1/notifications/booking-confirmation` for confirmed booking `98194de8-9b94-42ea-920e-5b1cf774dacc`.
- `notification_logs` WhatsApp channel: **failed** with Meta `(#131030) Recipient phone number not in allowed list`.
- Email channel independently **sent** (not blocking WhatsApp).
- This is NOT a template-shape / body-param mismatch. Credentials + Graph path work; sandbox/allowlist blocks the recipient (`7418529630`).

#### Escalation

- Coordinator: add test recipient(s) in Meta WhatsApp allowed list (or use a production-ready WABA number), then re-hit the notifications endpoint.
- Optional for Rusty only if product wants E.164 normalization (prefix country code) — current Meta error is allowlist, not format.

### 2026-12-05 — OpenSpec archive — web-ui-tailwind-alignments (+ platform follow-up)

- **From:** Danny (Lead / Architect)
- **Status:** recorded
- **Trigger:** Approved Basher revision of `web-ui-tailwind-alignments` (archive-ready: yes); Linus/Rusty lockouts no longer block archive.

#### Archive outcome

##### 1. `web-ui-tailwind-alignments` — COMPLETE

| Item | Result |
|------|--------|
| Commands | `openspec list --json`; `openspec instructions archive --change web-ui-tailwind-alignments --json`; `openspec status --change web-ui-tailwind-alignments --json`; `openspec instructions specs --change web-ui-tailwind-alignments --json`; agent sync of delta → main; `openspec validate --specs`; move to archive |
| Artifacts / tasks | All done; 11/11 tasks complete |
| Specs synced | **Yes** — created `openspec/specs/web-ui-figma/spec.md` from ADDED requirements (layout + Figma SoT) |
| Archive path | `openspec/changes/archive/2026-12-05-web-ui-tailwind-alignments/` |
| Validate | `openspec validate --specs` passed for `web-ui-figma` |

##### 2. `build-bobal-booking-platform` — COMPLETE (follow-up)

| Item | Result |
|------|--------|
| Status before archive | 37/37 complete; all artifacts done; ADDED-only deltas; no archive collision |
| Specs synced | **Yes** — created main specs for shared platform capabilities; `web-ui-figma` already present (kept richer Tailwind/layout requirements from web-ui archive; overlapping ADDED reqs already matched) |
| Archive path | `openspec/changes/archive/2026-12-05-build-bobal-booking-platform/` |
| Validate | `openspec validate --specs` — 7 passed, 0 failed |

#### What landed in `openspec/specs/`

- `web-ui-figma/spec.md` (from web-ui archive; retained desktop/mobile layout requirements)
- `admin-catalog/spec.md`
- `booking-notifications/spec.md`
- `catalog-discovery/spec.md`
- `identity/user-auth/spec.md`
- `payments-razorpay/spec.md`
- `show-booking/spec.md`

#### Active changes remaining

None (`openspec list` → empty `changes`).

#### Blockers

None. No product code changes made.

#### Notes

- `squad_decide` / squad_state MCP unavailable on this host; recorded here as a direct inbox drop for Scribe merge.
- No lifecycle hooks returned by `openspec instructions archive` for either change.

### 2026-12-05 — Re-review verdict: web-ui-tailwind-alignments (Basher revision) (APPROVE)

- **From:** Danny (Lead / Architect)
- **Status:** recorded
- **Change:** `openspec/changes/web-ui-tailwind-alignments`
- **Artifact reviewed:** Basher revision (`.squad/decisions/inbox/basher-web-ui-tailwind-52-revision.md` + `.squad/scratch/basher-5.2/`)
- **Author reviewed:** Basher (Platform Dev)
- **Prior lockouts:** Linus (original), Rusty (first rejected revision)
- **Verdict:** **APPROVE**

#### Independent verification (System.Drawing)

| File | Verified WxH | Required |
|------|--------------|----------|
| `home-1440.png` | **1440×3294** | ~1440 ✓ |
| `home-390.png` | **390×8928** | ~390 ✓ |
| `theater-1440.png` | **1440×2200** | ~1440 ✓ |
| `theater-390.png` | **390×5241** | ~390 ✓ |
| `checkout-1440.png` | **1440×1800** | ~1440 ✓ |
| `checkout-390.png` | **390×3829** | ~390 ✓ |

Widths match claimed viewports exactly. Prior Rusty 788×500 mislabel class of failure is cleared. Home evidence is present. Full-page heights support below-fold section-order review.

Figma refs present: `figma-home-296-444.png`, `figma-theater-296-814.png`, `figma-checkout-296-1198.png`.

#### Spot-check vs Figma / prior requirements

- **Home (`296:444`):** Header + hero + Upcoming + category row + Elsewhere + footer order holds at 1440 and 390; mobile single-column stack; copy/hierarchy consistent with desktop pack (cropped 390 top confirms “Favourite Mandap”).
- **Theater (`296:814`):** Light theme; title → tagline → venue/date/time → body → price → CTA; ink meta icons (map / calendar / **clock**); Elsewhere four-card fallback (Bakshi / Lagoon / Konark / Theatres) when catalog thin.
- **Checkout (`296:1198`):** Light theme; summary column `lg:grid-cols-[…_380px]`; label **GST** (not “GST on fee”); Razorpay-only chrome (no custom card/UPI credential inputs — intentional vs Figma credential fields per design/spec exception); mobile stacks form above summary.
- **Task 5.2** marked `[x]` with six true-viewport captures now verified — prior REJECT gap closed.

#### Archive readiness

- **Archive-ready: yes.** Danny may proceed with archive of `web-ui-tailwind-alignments` (Danny owns archive; not claimed by Basher).

#### Advisories (optional; not reject drivers)

- Mobile chrome at 390 stacks search / city / Sign in under the logo — expected responsive flex, not a Figma absolute-layout defect (design decision 5 / migration notes).
- Checkout primary CTA remains **Hold tickets** (auth-gated hold flow) vs Figma “Confirm Payment” — consistent with Razorpay/hold product path already held in prior reviews.
- Fourth Elsewhere card still titles “Theatres” on a water image — matches Figma frame content, not a regression.
- Extremely tall full-page 390 Home (~8928px) is acceptable evidence; prefer retaining Playwright viewport-locked captures for future visual gates.

### 2026-12-05 — Basher revision note: web-ui-tailwind-alignments task 5.2

- **From:** Basher (Platform Dev)
- **Status:** recorded (revision; superseded by Danny APPROVE same date)
- **Change:** `openspec/changes/web-ui-tailwind-alignments`
- **Responds to:** Danny REJECT (double lockout; Linus + Rusty out)
- **Do not claim APPROVE** (verdict owned by Danny APPROVE entry above).

#### QA kept up

| Service | Port | How |
|---------|------|-----|
| API | `:3001` | `pnpm --filter @bobal/api dev` (restarted after seed/`nest build` dropped prior process) |
| Web | `:3003` | `PORT=3003 pnpm --filter @bobal/web dev` (3000/3002 occupied by stale Next) |
| Show | `c866f626-05fa-4bb0-860c-380595317d9e` | `pnpm --filter @bobal/api seed` → Odisha Theatre Showcase |

Captures via Playwright Chromium with `deviceScaleFactor: 1` and explicit `viewport` widths **1440** / **390** (full-page). Scratch: `.squad/scratch/basher-5.2/`.

#### Layout fixes made

1. **Theater meta icons (light theme):** replaced white header icons with Figma `#014142` ink variants; time row uses **clock** (was calendar duplicate).
2. **Theater hierarchy vs `296:814`:** title → Figma tagline → venue/date/time → body → price → CTA (removed misplaced category-above-title).
3. **Theater Elsewhere:** when catalog has &lt;4 related shows, fall back to the same four Figma cards as Home (Bakshi / Lagoon / Konark / Theatres) instead of echoing the single seeded show.
4. **Time range:** show `startsAt – endsAt` when available.

#### Task 5.2

Marked **`[x]`** only after the six true-viewport captures existed and dimension verification passed.

### 2026-12-05 — Re-review verdict: web-ui-tailwind-alignments (REJECT)

- **From:** Danny (Lead / Architect)
- **Status:** recorded
- **Change:** `openspec/changes/web-ui-tailwind-alignments`
- **Artifact reviewed:** Rusty revision (`.squad/decisions/inbox/rusty-web-ui-tailwind-52-revision.md` + `.squad/scratch/rusty-5.2/`)
- **Author reviewed:** Rusty (revision author lockout applies)
- **Prior lockout:** Linus remains locked out of this artifact
- **Verdict:** **REJECT**

#### Reasons for REJECT (requirements / decisions)

1. **Task 5.2 still not evidenced at required viewports.** Design decision 5 and task 5.2 require spot-checks of Home, Theater, and Checkout at **~1440px** and **~390px** against Figma. Files in `.squad/scratch/rusty-5.2/` named `theater-1440.png`, `theater-390.png`, `checkout-1440.png`, and `checkout-390.png` are each **788×500** pixels — not ~1440 and not ~390. Renaming default browser captures does not satisfy the checklist.
2. **Home evidence missing from the scratch pack.** Task 5.2 covers Home as well as Theater/Checkout. The revision inbox claims Home was reconfirmed; `.squad/scratch/rusty-5.2/` contains no Home captures (only Theater/Checkout + Figma refs).
3. **Captures are too shallow to verify acceptance criteria.** At 788×500 the submitted renders cannot support the required checks for header clipping, icon sizing, sticky checkout summary (~380px), Theater elsewhere grid/footer, or mobile single-column stack. Marking 5.2 done with that gap repeats the prior REJECT class of failure (checklist marked complete without the mandated verification).

#### What holds (not reject drivers)

- **Catalog unblock claim is plausible:** Seeded show id `c866f626-05fa-4bb0-860c-380595317d9e`, migrations/seed narrative, and Basher-not-needed for “API broken” are consistent with prior REJECT guidance; live `:3001`/`:3002` were not reachable during this re-review and are not used as reject drivers.
- **Code-level advisory fixes claimed:** Checkout summary label is `GST` (not “GST on fee”); Theater category fallback is `"Theater"`; Razorpay-only pay chrome remains; `globals.css` has Google Fonts `@import` before `@import "tailwindcss"` plus `@source "../**/*.{ts,tsx}"`.
- **Light Theater/Checkout + brand tokens** still hold relative to prior review.

#### Revision owner (not Rusty, not Linus)

- **Owner:** **Basher** (Platform Dev)
- **Why:** Double lockout — Linus (original) and Rusty (this rejected revision). Basher can keep API/web QA up, force true viewport captures (~1440 / ~390), and land any layout deltas found. No other unlocked UI owner is on the roster; do not reassign to Linus or Rusty for this artifact.

##### Required before re-review

1. Capture **Home, Theater, and Checkout** at **~1440** and **~390** (six screenshots) with dimensions matching the claimed widths (± small chrome variance). Store under `.squad/scratch/` with Figma refs for `296:444` / `296:814` / `296:1198`.
2. Fix any layout/hierarchy/header/icon/section-order deltas found vs Figma; keep Razorpay-only and light Theater/Checkout.
3. Leave task **5.2 unchecked** until those viewport renders are verified; then re-submit for Danny re-review (not Rusty, not Linus).

#### Archive readiness

- **Archive may NOT proceed** until a re-review returns **APPROVE**.

#### Advisories (optional; not reject drivers)

- Prefer Playwright/`browser_resize` (or equivalent) so evidence width equals the viewport under test; do not crop or use default ~800×500 IDE browser panes for 5.2.
- Include full-page or scrolled composites when sticky summary / Elsewhere / footer are below the fold so section order is reviewable.
- Live QA ports were down during re-review; start API+web before capturing.

### 2026-12-05 — Review verdict: web-ui-tailwind-alignments (REJECT)

- **From:** Danny (Lead / Architect)
- **Status:** recorded
- **Change:** `openspec/changes/web-ui-tailwind-alignments`
- **Author reviewed:** Linus (author lockout on revision)
- **Verdict:** **REJECT**

#### Brand-token inbox decision

- **Proposal:** `.squad/decisions/inbox/linus-brand-tokens-figma-align.md` (merged; see Active **Web brand tokens**)
- **Status:** **accepted**
- **Why:** Aligns `@bobal/shared/brand.css` to Figma teal/orange `#014142` / `#fb620f` already required by this change’s design (task 1.2) and the active “Web brand tokens” / Figma-MCP decisions. Monorepo-wide alias impact is acceptable; consumers keep `--teal` / `--orange`.

#### Reasons for REJECT (requirements / decisions)

1. **Task 5.2 incomplete while marked done.** Tasks + design decision 5 require spot-checking **Home, Theater, and Checkout** renders at ~1440px and ~390px against Figma screenshots before marking done. Linus verified Home only; live Theater/Checkout pixel check was blocked by catalog API 404 and never completed by alternate means (fixture/seed show). Marking 5.2 complete with that known gap fails the change’s own acceptance checklist.
2. **Design decision 5 (“Verify against Figma MCP screenshots”) not fully met for Theater/Checkout.** Figma MCP rebuild context for `296:814` / `296:1198` satisfies build-time design-context (tasks 4.1–4.2 / spec “Implementers must use Figma design context”), but does **not** substitute for the required post-build render comparison of those screens.

#### What holds (not reject drivers)

- **Theater/Checkout light theme:** Intentional and correct. Figma nodes `296:814` and `296:1198` are light frames; prior dark styling was drift. Spec: Figma is source of truth.
- **Razorpay-only payment entry:** Holds. Checkout shows static method chrome; no custom card/UPI credential inputs; Razorpay Checkout script remains the entry path (proposal / design / spec exception).
- **Tailwind setup + tokens + chrome + Home rebuild + purge of `.figma-*`:** Plausible and consistent with proposal/design/tasks 1.x–3.x / 5.1. `pnpm --filter @bobal/web typecheck` succeeds on review spot-check.

#### Revision owner (not Linus)

- **Owner:** **Rusty** (Full-Stack Dev)
- **Why:** Author lockout on Linus; Rusty can unblock a show for render (fixture/seed or catalog path) and finish UI visual verification without waiting on a pure frontend re-author. Escalate catalog 404 root-cause to **Basher** only if the API itself is broken and fixtures are insufficient.

##### Required before re-review

1. Make Theater (`296:814`) and Checkout (`296:1198`) renderable in local QA (seed/fixture show or working catalog).
2. Complete task 5.2 for **Theater and Checkout** at ~1440 and ~390 against Figma screenshots; fix any layout/hierarchy deltas found.
3. Leave 5.2 unchecked until those renders are verified; then re-submit for Danny re-review.

#### Archive readiness

- **Archive may NOT proceed** until a re-review returns **APPROVE**.

#### Advisories (optional; not reject drivers)

- Category / auth / admin still use legacy non-Tailwind chrome CSS; out of proposal scope (“shared chrome only”).
- Non-`.figma-*` legacy rules remain in `globals.css` for those screens — consistent with task 5.1 wording.
- Checkout summary label “GST on fee” vs Figma/spec shorthand “GST” — minor copy drift; align if touching the form during revision.

### 2026-12-07 — Basher: WhatsApp mobile-login OTP template (tooling prepared; registration pending)

- **From:** Basher (Platform Dev)
- **Status:** prepared; Meta registration blocked by expired access token
- **Date:** 2026-12-07
- **Task:** Register separate `bobal_mobile_login_otp` WhatsApp template for mobile login OTP flow

#### Decisions

- Use a **separate** `bobal_mobile_login_otp` template so the existing booking-confirmation template remains unchanged.
- Register as Meta category `authentication`, locale `en_US`, with preset OTP body, security recommendation, five-minute expiration footer, copy-code OTP button, and 300-second message TTL.
- Use Graph API `v25.0` for template-management tooling.
- Keep OTP template configuration in `WHATSAPP_OTP_TEMPLATE_NAME` and `WHATSAPP_OTP_TEMPLATE_LOCALE`; keep booking confirmation on its existing template keys (`WHATSAPP_TEMPLATE_NAME` / `WHATSAPP_TEMPLATE_LOCALE`).
- Reuse `scripts/register-whatsapp-otp-template.mjs` for WABA discovery and template registration. Script persists only non-secret WhatsApp identifiers/configuration; never prints credentials.

#### Registration outcome

WABA discovery was attempted from the configured phone number ID. Meta rejected with `code 190`, `subcode 463` (expired access token) — no create-template POST was possible; no template ID or approval state exists yet.

After replacing the token locally, run `pnpm whatsapp:register-otp`. Successful WABA discovery will populate the missing WABA ID in the local gitignored environment file.

---

### 2026-12-07 — Danny: WhatsApp mobile-login OTP template review (REJECT)

- **From:** Danny (Lead / Architect)
- **Status:** rejected
- **Date:** 2026-12-07
- **Author reviewed:** Basher
- **Verdict:** **REJECT**
- **Required reviser:** Rusty (Basher locked out)

#### Reasons

1. Meta rejected WABA discovery because the access token expired — no template was created, no template ID exists, and no approval state was returned. Retry-ready tooling is not equivalent to completed registration.
2. `--dry-run` was not side-effect-free by default. The script persisted `WHATSAPP_API_VERSION`, `WHATSAPP_OTP_TEMPLATE_NAME`, and `WHATSAPP_OTP_TEMPLATE_LOCALE` before reaching the dry-run branch. A dry run must not modify `.env` unless persistence is explicitly requested.

#### What passed

- Graph payload matches Meta's copy-code AUTHENTICATION template structure: `category: "authentication"`, preset body with security recommendation, expiration footer, OTP/copy-code button, 300-second message TTL.
- Token handling sound: access token read from gitignored env, sent only in Authorization header, omitted from all output.
- Booking-confirmation configuration (`WHATSAPP_TEMPLATE_NAME` / `WHATSAPP_TEMPLATE_LOCALE`) remains separate and intact.
- Package wiring, documented dry-run with `--no-persist`, and `git diff --check` passed.

#### Required revision

Rusty must make dry-run non-mutating by default. After credential owner refreshes local Meta token, Rusty must rerun registration and record actual Meta result (template ID and status on success, or new actionable API failure). **Re-review required.**

---

### 2026-12-07 — Rusty: WhatsApp mobile-login OTP template revision (dry-run fixed; re-review pending)

- **From:** Rusty (Full-Stack Dev)
- **Status:** revision accepted (Danny APPROVE — credential blocker; human action required)
- **Date:** 2026-12-07
- **Responds to:** Danny REJECT of Basher's original registration tooling

#### Revision

- `--dry-run` now forces persistence off before any environment-file write can occur.
- README documents that dry-run neither calls Meta nor modifies `.env`.
- SHA-256 before/after check verified root `.env` remained byte-for-byte unchanged during dry-run.
- Existing booking-confirmation keys (`WHATSAPP_TEMPLATE_*`) remain untouched; OTP configuration uses separate `WHATSAPP_OTP_TEMPLATE_*` keys.

#### Verification

- `node --check scripts/register-whatsapp-otp-template.mjs` — passed.
- `node scripts/register-whatsapp-otp-template.mjs --dry-run` — passed and reported intended non-secret OTP configuration.
- IDE lint check — no errors.

#### Live registration result

One live registration attempt reached Meta and failed with HTTP 401, `code 190`, `subcode 463` (expired access-token session). No template was created; no Meta template ID or approval state to report.

#### Pending action

Replace expired access token in local gitignored `.env`, then run:
1. `pnpm whatsapp:register-otp -- --dry-run`
2. `pnpm whatsapp:register-otp`

The second command must return an actual template ID and status before registration is considered complete.

---

### 2026-12-07 — Danny: WhatsApp OTP template re-review (APPROVE — credential blocker)

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-07
- **Author reviewed:** Rusty
- **Responds to:** Rusty's revision of Basher's original tooling
- **Verdict:** **APPROVE** (with credential blocker — human action required)

#### Checklist

| # | Requirement | Result |
|---|-------------|--------|
| 1 | `--dry-run` does NOT write `.env` | Pass — `options.persist = false` unconditionally set before any I/O; all `persistSafeValues` calls guarded by `if (options.persist)`; SHA-256 parity consistent |
| 2 | AUTHENTICATION OTP payload matches Meta requirements | Pass — `category: "authentication"`, `add_security_recommendation: true`, `code_expiration_minutes` (1–90, default 5), OTP copy-code button, `message_send_ttl_seconds` default 300 |
| 3 | Booking-confirmation template untouched | Pass — `WHATSAPP_OTP_TEMPLATE_*` keys separate from `WHATSAPP_TEMPLATE_*`; script only writes OTP and WABA ID keys |
| 4 | Expired token: script defect or credential blocker? | Credential blocker (human) — error code 190/463 is Meta session-expiry; script error surfacing is correct; retryable |
| 5 | README / documentation | Pass — register command, dry-run semantics, and `--dry-run` disables persistence documented |

#### Advisories (non-blocking)

- No `--help` flag — script throws "Unknown option" on `--help`; low priority.
- `persistSafeValues` for safe config fires before WABA discovery call on fresh environment; benign (non-secret values only).
- No idempotency guard — re-running after successful registration will attempt duplicate create; Meta rejects with error; acceptable.

#### Next human steps (required before registration is complete)

1. Refresh `WHATSAPP_ACCESS_TOKEN` in local gitignored `.env` with valid non-expired Meta System User token (needs `whatsapp_business_messaging` permission).
2. Run dry-run: `pnpm whatsapp:register-otp -- --dry-run`
3. Run live registration: `pnpm whatsapp:register-otp`
4. Confirm output shows `"result": "created"` with a non-null `templateId`.
5. Meta AUTHENTICATION template approval may be near-instant or up to 24 hours; poll Business Manager or re-run to check status.

---

### 2026-12-11 — Rusty: Serve show covers at /uploads via the API, and keep that directory out of rsync --delete

- **From:** Rusty
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/rusty-serve-show-covers-at-uploads-via-the-api-and-keep-that-directory-out-of-rsync-de.md

#### 2026-12-11T07-52-25: Serve show covers at /uploads via the API, and keep that directory out of rsync --delete.
**By:** Rusty
**What:** Serve show covers at /uploads via the API, and keep that directory out of rsync --delete.
**References:** Rusty, Basher, .github/scripts/vps-deploy.sh, .github/workflows/deploy.yml
**Why:** Live Upcoming Events cards already request https://dev.bobal.online/uploads/<file> (mediaUrl / imageUrl / coverImageUrl from the catalog). nginx sends /uploads to Next, and Next rewrites that path to the same public host because NEXT_PUBLIC_API_URL is https://dev.bobal.online/api/v1. The proxy loop ends in nginx 400 Request Header Or Cookie Too Large, so the cover never loads. There is no separate API host.

Decision: public cover URLs stay https://dev.bobal.online/uploads/<file>. vps-deploy.sh proxies location /uploads/ to http://127.0.0.1:3111 with no URI on proxy_pass, and sets API_ORIGIN=http://127.0.0.1:3111 before the web build so the Next rewrite targets the API process instead of the public host. deploy.yml rsync --delete excludes apps/api/uploads/ because those files are gitignored and must survive a git deploy.

This does not deploy the VPS. After the next deploy, hit one cover URL: 200 means the file was still on disk; 404 means an earlier rsync wiped it and the show image must be uploaded again in admin.

---

### 2026-12-11 — Basher: assembleDebug embeds index.android.bundle so the soft-launch APK launches without Metro

- **From:** Basher
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/basher-assembledebug-embeds-index-android-bundle-so-the-soft-launch-apk-launches-withou.md

#### 2026-12-11T07-56-35: assembleDebug embeds index.android.bundle so the soft-launch APK launches without Metro
**By:** Basher
**What:** assembleDebug embeds index.android.bundle so the soft-launch APK launches without Metro
**References:** apps/mobile/android/app/build.gradle, apps/mobile/package.json, apps/web/public/downloads/README.md
**Why:** The website debug APK is installed without a Metro server. React Native's Gradle plugin skips JS bundling for debuggableVariants, which defaults to ["debug"], so assembleDebug shipped no assets/index.android.bundle. Native loadScriptFromAssets then throws "Unable to load script" (JSLoader.cpp). apps/mobile/android/app/build.gradle now sets debuggableVariants = []. createBundleDebugJsAndAssets runs Expo export:embed (already bundleCommand) with dev=false, Hermes compiles it, and the debug APK packages index.android.bundle. Rebuild command (JDK 17, ANDROID_HOME set): cd apps/mobile/android && .\gradlew.bat assembleDebug --no-daemon. Metro is not part of this launch path. expo-asset ~11.0.5 is a direct mobile dependency because @expo/metro-config resolves expo-asset/tools/hashAssetFiles from the app root; without it export:embed fails before a bundle exists. This machine has no JDK 17 (only JDK 23 at C:\Program Files\Java\jdk-23) and no Android SDK, and apps/web/public/downloads/bobal.apk is absent (gitignored). The APK was not replaced. CI deploy.yml still runs assembleDebug with JDK 17 and bakes EXPO_PUBLIC_API_URL=https://dev.bobal.online/api/v1; that job will embed the bundle on the next main deploy. A local export:embed smoke test wrote a 2381614-byte JS bundle; hermesc emitted 963048-byte Hermes bytecode (magic c61fbc03). No emulator or adb device was available.

---

### 2026-12-11 — Danny: APPROVE serving show covers at /uploads via the API on port 3111, and excluding apps/api/uploads/ from rsync --delete

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/danny-approve-serving-show-covers-at-uploads-via-the-api-on-port-3111-and-excluding-ap.md

#### 2026-12-11T08-00-41: APPROVE serving show covers at /uploads via the API on port 3111, and excluding apps/api/uploads/ from rsync --delete.
**By:** Danny
**What:** APPROVE serving show covers at /uploads via the API on port 3111, and excluding apps/api/uploads/ from rsync --delete.
**References:** Rusty, decisions/inbox/rusty-serve-show-covers-at-uploads-via-the-api-and-keep-that-directory-out-of-rsync-de.md, .github/scripts/vps-deploy.sh, .github/workflows/deploy.yml, .github/scripts/upload-routing.test.mjs
**Why:** APPROVE Rusty's undeployed deploy-script change for missing Upcoming Events covers (Testing, konark, Jatra).

The live catalog already returns /uploads/<file>. nginx currently sends those paths to Next, and Next rewrites them back to https://dev.bobal.online, which loops until nginx returns 400 Request Header Or Cookie Too Large. Nest already serves apps/api/uploads at /uploads on API_PORT.

Checked against the diff:
- location /uploads/ uses proxy_pass http://127.0.0.1:3111 with no URI, so the /uploads prefix is not stripped. It is before location /.
- That port is how the API is started: set_env and export API_PORT=3111, main.ts listens on API_PORT, the repo-root .env is loaded from dist, and the existing /api/ proxy and health wait already use 127.0.0.1:3111.
- export API_ORIGIN=http://127.0.0.1:3111 is before pnpm --filter @bobal/web build. next.config.ts rewrites /uploads to that origin, so a request that still reaches Next does not loop to the public host.
- rsync --delete excludes apps/api/uploads/ (the directory Nest writes; gitignored contents). --delete-excluded is not set.

node --test .github/scripts/upload-routing.test.mjs passed (2). Those assertions fail if the exclude is removed, if proxy_pass is http://127.0.0.1:3111/ or port 3110, or if the API_ORIGIN export is removed.

No recorded decision conflicts. This change does not deploy. Covers stay broken until the next deploy; a 404 then means an earlier rsync already deleted the file and it must be uploaded again.

Advisory: the test is not referenced by a package test script. Nothing in the request or in decisions.md requires that.

---

### 2026-12-11 — Danny: APPROVE assembleDebug now packages index.android.bundle via debuggableVariants = [] plus expo-asset ~11.0.5, so a debug APK loads JS without Metro

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/danny-approve-assembledebug-now-packages-index-android-bundle-via-debuggablevariants-p.md

#### 2026-12-11T08-02-44: APPROVE: assembleDebug now packages index.android.bundle via debuggableVariants = [] plus expo-asset ~11.0.5, so a debug APK loads JS without Metro.
**By:** Danny
**What:** APPROVE: assembleDebug now packages index.android.bundle via debuggableVariants = [] plus expo-asset ~11.0.5, so a debug APK loads JS without Metro.
**References:** Basher
**Why:** Verdict: APPROVE.

Request: the installed debug APK failed in jniLoadScriptFromAssets / loadScriptFromAssets because index.android.bundle was not in the APK (Metro not running).

Evidence:
- apps/mobile/android/app/build.gradle sets debuggableVariants = [] inside the existing react {} block. bundleCommand is already export:embed. @react-native/gradle-plugin 0.76.9 TaskConfiguration.kt treats a variant as skip-bundle only when debuggableVariants contains that variant name (default convention is ["debug"] in ReactExtension.kt). An empty list makes isDebuggableVariant false for debug, so assembleDebug registers createBundleDebugJsAndAssets and adds generated/assets/react/debug (index.android.bundle) as an APK asset. Hermes stays on (gradle.properties hermesEnabled=true; the bundle task compiles bytecode). devEnabled is false on that task, which is the right customer bundle.
- Runtime still matches the red screen. android/gradle.properties has newArchEnabled=false, so launch uses ReactInstanceManager (old bridge). MainApplication.getUseDeveloperSupport() remains BuildConfig.DEBUG. When the packager is down and a bundle loader exists, ReactInstanceManager.recreateReactContextInBackgroundInner falls through to the asset loader. That is the loadScriptFromAssets path. When Metro is running, it still reloads from Metro. Empty debuggableVariants does not turn off local Metro.
- apps/mobile/package.json adds expo-asset@~11.0.5. Expo 52.0.49 bundledNativeModules.json pins expo-asset to ~11.0.5. Installed package is 11.0.5 and tools/hashAssetFiles.js exists. pnpm-lock.yaml records that direct importer. apps/mobile/node_modules/expo-asset is linked to that package, so export:embed can resolve the hasher from the app root.
- apps/web/public/downloads/README.md now says assembleDebug embeds the bundle because debuggableVariants is empty and the app loads assets/index.android.bundle without Metro. That matches the plugin and the bridge fallback. It does not claim the binary on disk was rebuilt.
- Decisions held: still assembleDebug, package com.bobal.app, no EAS, no Play Store, no apps/web/src edits, no secrets, EXPO_PUBLIC_API_URL not changed. .github/workflows/deploy.yml build-apk already runs JDK 17 assembleDebug and copies app-debug.apk to apps/web/public/downloads/bobal.apk, so the next main deploy picks this up.

Advisory (not a reject): apps/web/public/downloads/bobal.apk is absent locally (gitignored). This machine cannot assembleDebug. The red screen remains on already-installed builds until the next CI or JDK-17 assembleDebug. Same working tree also contains unrelated upload-routing edits (.github/scripts/vps-deploy.sh, .github/workflows/deploy.yml, .github/scripts/upload-routing.test.mjs, Rusty history). Those are outside this APK review and do not change the debug-APK path.

---

### 2026-12-11 — Danny: APPROVE: Windows --entry-file override keeps assembleDebug packaging assets/index.android.bundle; debuggableVariants = [] and export:embed are unchanged. Rebuilt bobal.apk matches the claimed hash and contains the bundle. No device was connected, so install was not done.

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/danny-approve-windows-entry-file-override-keeps-assembledebug-packaging-assets-index-a.md

#### 2026-12-11T09-53-24: APPROVE: Windows --entry-file override keeps assembleDebug packaging assets/index.android.bundle; debuggableVariants = [] and export:embed are unchanged. Rebuilt bobal.apk matches the claimed hash and contains the bundle. No device was connected, so install was not done.
**By:** Danny
**What:** APPROVE: Windows --entry-file override keeps assembleDebug packaging assets/index.android.bundle; debuggableVariants = [] and export:embed are unchanged. Rebuilt bobal.apk matches the claimed hash and contains the bundle. No device was connected, so install was not done.
**References:** Basher
**Why:** Verdict: APPROVE.

Request: fix the Android red screen (Unable to load script / index.android.bundle) by the approved approach, then rebuild and reinstall. Approved approach (Danny APPROVE 2026-12-11, merged): assembleDebug embeds index.android.bundle by debuggableVariants = [] in apps/mobile/android/app/build.gradle, plus expo-asset, no EAS, no Play Store, no apps/web/src edits, no secrets, JDK 17.

Working tree product change is only apps/mobile/android/app/build.gradle (plus Basher history, which is not product). Diff:
- absoluteEntry is the same node resolveAppEntry(..., android, absolute) call the previous entryFile line already used. Running it from apps/mobile/android prints D:\Nimble\bobal-online\apps\mobile\index.ts, and that file exists (registerRootComponent).
- entryFile = file(absoluteEntry) is the previous entryFile assignment, only extracted to a variable.
- extraPackagerArgs = ["--entry-file", absoluteEntry.replace("\\", "/")]. React Native gradle-plugin 0.76.9 BundleHermesCTask.getBundleCommand adds its own --entry-file first (Os.cliPath: relative on Windows, absolute on Linux/Mac) and addAll(extraPackagerArgs) after it. Expo CLI export:embed types --entry-file as String via the arg package, which overwrites on a repeat, so the last value is the one Metro uses. bundleCommand remains "export:embed". debuggableVariants remains []. TaskConfiguration.kt still registers createBundleDebugJsAndAssets when the variant name is not in that list.
- On Linux CI, cliPath is already absolute and resolveAppEntry absolute is a POSIX path (backslash replace is a no-op), so the repeated flag still points at apps/mobile/index.ts. It does not hardcode a Windows path and does not skip packaging.

APK (not rebuilt by this review):
- apps/web/public/downloads/bobal.apk and apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk are both 125,956,165 bytes, mtime 2026-12-11T15:17:28+05:30, SHA256 C5B911560942F7FBC5EE5472E585737E8680269DE4ADFE6FA401222748E9F6B9.
- Zip listing includes assets/index.android.bundle at 963,048 bytes.

Install: no device was connected, so the APK was not installed. That is an environment limit, not a defect in this change, and it does not require a revision.

Decisions held: assembleDebug, debuggableVariants = [], export:embed, package com.bobal.app, copy to apps/web/public/downloads/bobal.apk, no EAS, no Play Store, no apps/web/src edits, no secrets.

---

### 2026-12-11 — Linus: Home event cards slide catalog mediaUrls; the card strip uses a thin teal scrollbar

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/linus-home-event-cards-slide-catalog-mediaurls-the-card-strip-uses-a-thin-teal-scrollb.md

#### 2026-12-11T17-10-15: Home event cards slide catalog mediaUrls; the card strip uses a thin teal scrollbar.
**By:** Linus
**What:** Home event cards slide catalog mediaUrls; the card strip uses a thin teal scrollbar.
**References:** Home 296:444, catalog mediaUrls
**Why:** Upcoming event cards on Home read the existing public catalog field mediaUrls (the first entry is still the card image; imageUrl, coverImageUrl, and mediaUrl remain the single-photo fallback). When mediaUrls has two or more photos, each card translates to the next photo every 1 second, loops, pauses while document.visibilityState is hidden, and shows only the first photo under prefers-reduced-motion. The upcoming-events strip scrollbar is scoped to .upcoming-events-scroll: 6px thumb using --teal at 48% opacity and a transparent track. Figma Home 296:444 has no carousel, so this interval and scrollbar treatment take precedence. No admin, API, or database changes.

---

### 2026-12-11 — Danny: APPROVE Linus's per-card 1s photo carousel and scoped transparent teal scrollbar

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/danny-approve-linus-s-per-card-1s-photo-carousel-and-scoped-transparent-teal-scrollbar.md

#### 2026-12-11T17-19-49: APPROVE Linus's per-card 1s photo carousel and scoped transparent teal scrollbar.
**By:** Danny
**What:** APPROVE Linus's per-card 1s photo carousel and scoped transparent teal scrollbar.
**References:** Linus, apps/web/src/components/event-card-photos.tsx, apps/web/src/app/page.tsx, apps/web/src/app/globals.css
**Why:** Verdict: APPROVE.

Reviewer: Danny. Author of the work: Linus. No product code was changed in this review.

Requirement 1 — each upcoming-event card with more than one catalog photo slides automatically every 1 second.
Met. apps/web/src/components/event-card-photos.tsx sets INTERVAL_MS to 1000 and advances the slide index on that interval. Motion is transform: translateX, with a 400ms ease-out, not an opacity crossfade. slides clones the first photo only so the strip can loop. sliding is count > 1 (and not reduced motion), so a single photo renders one still frame and the interval effect returns immediately. apps/web/src/app/page.tsx passes show.mediaUrls through showPhotos into EventCardPhotos on every UpcomingEventCard. The catalog already exposes mediaUrls for admin uploads (apps/api/src/catalog/catalog.service.ts withPublicImages).

Requirement 2 — replace the thick solid gray strip scrollbar with a slightly transparent one, and keep the row scrollable.
Met. The strip keeps overflow-x-auto and only gains the class upcoming-events-scroll when there are more than three shows. apps/web/src/app/globals.css styles only that class: WebKit thumb height 6px, track transparent, thumb color-mix(in srgb, var(--teal) 48%, transparent), arrow buttons hidden. scrollbar-width / scrollbar-color are limited to browsers without ::-webkit-scrollbar so Chrome does not drop the custom thumb. No other scrollbar in globals.css, the nav, or the admin table was restyled.

Team decisions: thumb uses --teal from @bobal/shared/brand.css (#014142), not a new palette. The page.tsx diff does not change title, description, venue, date, price, or Book Now. Layout outside the photo well is unchanged apart from the scrollbar class on the existing strip, so a Figma 296:444 lookup was not required.

Advisories (not required by the request or the decisions): prefers-reduced-motion keeps the first photo still; visibilitychange clears the interval while the tab is hidden and restarts it when visible. Neither path runs during a visible tab with normal motion. Photo bytes 404ing is outside this diff; the index and translate still advance. Port 3000 was not listening, so this verdict is from the diff and call sites, not a live page.

No revision owner. Linus's change can stand.

---

### 2026-12-11 — Linus: Approved event-card carousel restored onto local feat/show-cards-admin as e99a6c38881d511abbe9ff163212f7ba365006b7

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/linus-approved-event-card-carousel-restored-onto-local-feat-show-cards-admin-as-e99a6c.md

#### 2026-12-11T17-46-40: Approved event-card carousel restored onto local feat/show-cards-admin as e99a6c38881d511abbe9ff163212f7ba365006b7.
**By:** Linus
**What:** Approved event-card carousel restored onto local feat/show-cards-admin as e99a6c38881d511abbe9ff163212f7ba365006b7.
**References:** feat/show-cards-admin, 5b8243c393b618f0b0613dc8ebaafe008d3111b4, e99a6c38881d511abbe9ff163212f7ba365006b7
**Why:** Cherry-picked 5b8243c393b618f0b0613dc8ebaafe008d3111b4 ("Slide multi-photo event cards and restyle the card-strip scrollbar.") onto local feat/show-cards-admin (parent 999ce2a). Cherry-pick was clean. New commit e99a6c38881d511abbe9ff163212f7ba365006b7 changes only apps/web/src/components/event-card-photos.tsx, apps/web/src/app/page.tsx, and apps/web/src/app/globals.css. Behavior matches Danny's 2026-12-11 approval: multi-photo upcoming cards slide every 1s (translateX, 400ms ease-out, loop, pause when hidden, first photo only under prefers-reduced-motion); upcoming strip scrollbar scoped to .upcoming-events-scroll using --teal. Not pushed. pnpm --filter @bobal/web typecheck passed.

---

### 2026-12-11 — Basher: Event-card carousel is ready locally; GitHub auth blocked push, so main and the dev deploy were not updated

- **From:** Basher (Platform Dev)
- **Status:** recorded
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/basher-event-card-carousel-is-ready-locally-github-auth-blocked-push-so-main-and-the-de.md

#### 2026-12-11T17-49-27: Event-card carousel is ready locally; GitHub auth blocked push, so main and the dev deploy were not updated.
**By:** Basher
**What:** Event-card carousel is ready locally; GitHub auth blocked push, so main and the dev deploy were not updated.
**References:** Danny, Rusty, restore/event-card-carousel, ced34eb50897a71449c52eca1eeeae211319b5a8
**Why:** Cherry-picked Danny-approved commit 5b8243c (Slide multi-photo event cards and restyle the card-strip scrollbar) onto restore/event-card-carousel as ced34eb50897a71449c52eca1eeeae211319b5a8, parent origin/main e460373ba2ccfb2c9b0c8cb19b34a159ee006e23. git diff origin/main...HEAD is only apps/web/src/components/event-card-photos.tsx, apps/web/src/app/page.tsx, and apps/web/src/app/globals.css. Did not edit deploy scripts; /uploads/ still proxies to 127.0.0.1:3111 and apps/api/uploads/ stays out of rsync --delete (Rusty, 2026-12-11). Push failed: HTTPS 403 (account chitaranjan795 has no write access to tradernimble/bobal-online) and SSH publickey denied. gh is not installed. No PR URL. main was not updated and the Deploy workflow did not start. Local branch remains in D:\Nimble\bobal-event-cards-ship. D:\Nimble\bobal-online stayed on feat/show-cards-admin.

---

### 2026-12-11 — Danny: APPROVE cherry-pick e99a6c3 of the home event-card carousel onto local feat/show-cards-admin

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/danny-approve-cherry-pick-e99a6c3-of-the-home-event-card-carousel-onto-local-feat-show.md

#### 2026-12-11T17-52-37: APPROVE cherry-pick e99a6c3 of the home event-card carousel onto local feat/show-cards-admin.
**By:** Danny
**What:** APPROVE cherry-pick e99a6c3 of the home event-card carousel onto local feat/show-cards-admin.
**References:** Linus, 5b8243c393b618f0b0613dc8ebaafe008d3111b4, e99a6c38881d511abbe9ff163212f7ba365006b7, feat/show-cards-admin
**Why:** Verdict: APPROVE.

Reviewer: Danny. Author of the cherry-pick: Linus. No product code was edited in this review.

Requirement: restore the approved home event-card carousel onto the local checkout, changing nothing else.

Evidence:
- Branch is feat/show-cards-admin. HEAD is e99a6c38881d511abbe9ff163212f7ba365006b7. Tracking origin/feat/show-cards-admin is ahead 1. git branch -r --contains e99a6c3 is empty, so the commit was not pushed. origin/feat/show-cards-admin is still 999ce2a.
- git show --stat for 5b8243c393b618f0b0613dc8ebaafe008d3111b4 and e99a6c3 lists the same three files: apps/web/src/app/globals.css, apps/web/src/app/page.tsx, apps/web/src/components/event-card-photos.tsx (141 insertions, 3 deletions). git range-diff 5b8243c^..5b8243c e99a6c3^..e99a6c3 reports the commits equivalent (=). git patch-id --stable is f422209a6b158ea40444c01aa556fbe5523ba679 for both.
- Behavior matches the 2026-12-11 approval: INTERVAL_MS 1000, translateX, 400ms ease-out, loop via a cloned first slide, interval cleared while document.visibilityState is hidden, first photo only when prefers-reduced-motion is reduce, single photo stays still (sliding requires count > 1). Scrollbar rules are only on .upcoming-events-scroll: WebKit thumb height 6px, color-mix(in srgb, var(--teal) 48%, transparent), transparent track. page.tsx only adds that class on the existing upcoming strip and swaps the card image for EventCardPhotos. Title, price, and Book Now are outside the diff. --teal is referenced, not redefined.
- Parents differ (5b8243c parent e460373, e99a6c3 parent 999ce2a), which is the cherry-pick. The patch itself does not.

Unstaged .squad history and memory audit files are not in the commit.

No revision owner. The cherry-pick can stand.

---

### 2026-12-11 — Linus: Mobile showtimes use the device timezone; seat max 10 is client-only

- **From:** Linus (Frontend Dev)
- **Status:** accepted (showtime device-timezone clause superseded 2026-12-12 by the admin wall-clock decision; seat max, account label, confirmation title, type, and back-stack stand)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/linus-mobile-showtimes-use-the-device-timezone-seat-max-10-is-client-only.md

#### 2026-12-11T18-11-33: Mobile showtimes use the device timezone; seat max 10 is client-only.
**By:** Linus
**What:** Mobile showtimes use the device timezone; seat max 10 is client-only.
**References:** apps/mobile, apps/web/src/lib/show-time.ts, apps/api/src/bookings/dto/create-booking.dto.ts
**Why:** Customer mobile (apps/mobile) formats public catalog startsAt/endsAt on the device, not as a raw ISO string and not with a new server field. Date is weekday, day, month with no year (Saturday, 12 December). Time is a 12-hour range with lowercase am/pm (7:00 pm – 10:00 pm). A missing end shows the start clock only. This is the device local timezone. Web show-time.ts still formats those same UTC fields as wall-clock UTC so admin-entered times do not shift by +5:30 in the browser. An India phone will therefore show a different clock than the website for the same instant (example: 2026-12-15T04:30:00.000Z is Tuesday, 15 December, 10:00 am IST).

Seat quantity buttons now go to 10. CreateBookingDto is @Min(1) with no max of 4, so this is client-only. Inventory checks and server validation are unchanged.

Account label is the session user's name, then email, then Account. Login, register, and refresh already return that user; the app stores it. There is no profile route. Confirmation leads with the show title (show or showtime.show). The ticket reference stays on the bookings list.

Body text defaults to DM Sans at 14. Headings keep their own sizes and use the matching DM Sans weight. Top safe-area inset comes from react-native-safe-area-context. Hardware back pops the in-app stack and does not call exit; only the root tab shell can leave the app.

---

### 2026-12-11 — Danny: APPROVE 753b403 mobile showtime, account, and back-stack UI

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE; showtime device-timezone clause superseded by APPROVE 6a5adce on 2026-12-12)
- **Date:** 2026-12-11
- **Inbox:** decisions/inbox/danny-approve-753b403-mobile-showtime-account-and-back-stack-ui.md

#### 2026-12-11T18-18-32: APPROVE 753b403 mobile showtime, account, and back-stack UI.
**By:** Danny
**What:** APPROVE 753b403 mobile showtime, account, and back-stack UI.
**References:** 753b40358194c96d7a102df3c22575b75bcce35c, Linus, Rusty, Basher
**Why:** APPROVE commit 753b40358194c96d7a102df3c22575b75bcce35c on fix/mobile-showtime-account-ui.

1. Pass. showtime.ts formatShowDate / formatShowClock / formatShowTimeRange use device-local Date getters (weekday, day, month; 12-hour range with an en dash; missing end is start only). App.tsx ShowtimeLines uses that on ShowScreen detail and picker, CheckoutScreen summary, and TicketsScreen.
2. Pass. ConfirmationScreen shows bookingShowName, not the ticket code. TicketsScreen still prints the ticket ref. confirmButton is full width with minHeight 56 and horizontal/vertical padding.
3. Pass. accountDisplayName returns name, else email, else "Account". AccountScreen renders that. "Bobal customer" is gone. Session user name comes from the existing login/refresh user payload.
4. Pass. MAX_SEATS is 10 in App.tsx pay() and the quantity buttons. CreateBookingDto is @Min(1) with no max of 4. bookings.service.ts still rejects insufficient inventory. No auth bypass.
5. Pass. installDmSansText sets DM Sans on Text and TextInput. BODY_FONT_SIZE is 14; heading styles keep larger fontSize. No other fontFamily on mobile screens.
6. Pass. Root hardwareBackPress pops when the stack is nested and returns false only at the root. It never calls exit or finish. Header back calls pop().
7. Pass. ScreenShell pads with useSafeAreaInsets().top. The old auth paddingTop 64 band is gone.

Exclusions hold: commit touches only apps/mobile and pnpm-lock.yaml; dirty .squad files are not in the commit; the commit is not on any remote branch.

Per Linus 2026-12-11: mobile showtimes use the device timezone; seat max 10 is client-only.

---

### 2026-12-12 — Linus: Mobile showtimes use the admin wall clock stored on the UTC fields, same as the website

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE 6a5adce)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/linus-mobile-showtimes-use-the-admin-wall-clock-stored-on-the-utc-fields-same-as-the-w.md

#### 2026-12-12T08-33-52: Mobile showtimes use the admin wall clock stored on the UTC fields, same as the website.
**By:** Linus
**What:** Mobile showtimes use the admin wall clock stored on the UTC fields, same as the website.
**References:** apps/mobile/src/showtime.ts, apps/mobile/src/price.ts, apps/web/src/lib/show-time.ts
**Why:** Overrides the earlier decision that mobile showtimes use the device timezone. Admin writes the typed clock onto startsAt/endsAt as UTC (`YYYY-MM-DDTHH:mm:00.000Z`) with no offset conversion. Mobile formats those fields with the UTC calendar date and UTC clock (getUTCDay/getUTCDate/getUTCMonth/getUTCHours/getUTCMinutes), so 2026-12-15T04:30:00.000Z–2026-12-15T07:30:00.000Z renders as Tuesday, 15 December and 4:30 am – 7:30 am on the showtime picker, checkout summary, and bookings. A missing end time still shows the start clock only.

Show cards use catalog startingPricePaise (paise string; 15000 = ₹150), the minimum active ticket price. Format rupees by dividing by 100, drop .00 for whole rupees, and keep paise otherwise (From ₹100.50). When startingPricePaise is null, omit the From ₹ line. Do not fall back to startingPrice, minPrice, or ₹0.

---

### 2026-12-12 — Danny: APPROVE 6a5adce mobile catalog prices and UTC wall-clock showtimes

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/danny-approve-6a5adce-mobile-catalog-prices-and-utc-wall-clock-showtimes.md

#### 2026-12-12T08-36-36: APPROVE 6a5adce mobile catalog prices and UTC wall-clock showtimes.
**By:** Danny
**What:** APPROVE 6a5adce mobile catalog prices and UTC wall-clock showtimes.
**References:** 6a5adce3d23d09133938674bfcc68ba832a98068, Linus, apps/mobile/src/price.ts, apps/mobile/src/showtime.ts, apps/mobile/src/App.tsx
**Why:** APPROVE commit 6a5adce3d23d09133938674bfcc68ba832a98068 on fix/mobile-showtime-account-ui (author Linus). Not pushed (branch ahead 1 of origin). Commit files are only apps/mobile/scripts/check-show-display.mjs, apps/mobile/src/App.tsx, apps/mobile/src/api.ts, apps/mobile/src/price.ts, apps/mobile/src/showtime.ts. No web, API, or .squad paths.

1. Pass. Home cards read catalog startingPricePaise. apps/mobile/src/price.ts formatFromPrice treats a digit paise string as rupees ("15000" → "From ₹150", "10050" → "From ₹100.50"), drops .00 for whole rupees, keeps two digits otherwise, and returns null for null/undefined. apps/mobile/src/App.tsx HomeScreen renders the From line only when that result is non-null. The old startingPrice/minPrice/0 fallback is gone. apps/mobile/src/api.ts Show.startingPricePaise is the catalog field. node apps/mobile/scripts/check-show-display.mjs printed price "From ₹150" and missingPrice null.

2. Pass. This replaces the 2026-12-11 device-timezone decision (Linus inbox: admin wall clock on the UTC fields). apps/mobile/src/showtime.ts formatShowDate uses getUTCDay/getUTCDate/getUTCMonth and formatShowClock uses getUTCHours/getUTCMinutes. formatShowTimeRange returns start only when the end clock is empty. formatShowtime feeds ShowtimeLines. App.tsx uses ShowtimeLines on the ShowScreen picker (and its summary), CheckoutScreen, and TicketsScreen bookings. The check, run with local offset -330 where 04:30Z is 10:00 local, printed date "Tuesday, 15 December" and time "4:30 am – 7:30 am", and asserts a missing end is "4:30 am".

Exclusions hold.

---

### 2026-12-12 — Linus: Booking hero reuses the home-card photo carousel at 1s

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/linus-booking-hero-reuses-the-home-card-photo-carousel-at-1s.md

#### 2026-12-12T08-39-26: Booking hero reuses the home-card photo carousel at 1s
**By:** Linus
**What:** Booking hero reuses the home-card photo carousel at 1s
**References:** apps/web/src/components/event-card-photos.tsx, apps/web/src/app/shows/[showId]/page.tsx, 2026-12-11 Danny APPROVE card interval
**Why:** The show-detail photo well slides catalog mediaUrls with the existing EventCardPhotos behavior: INTERVAL_MS 1000, translateX, 400ms ease-out, first-slide clone loop, pause while the document is hidden, and a still first photo when prefers-reduced-motion is reduce. One photo, or an empty gallery that falls back to imageUrl/coverImageUrl/mediaUrl/placeholder, stays still. Home card markup, the 1s interval, and the upcoming-events scrollbar are unchanged. Local web only; no API or mobile change.

---

### 2026-12-12 — Danny: APPROVE: booking hero slides with the existing home-card photo component; single and empty galleries stay still

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/danny-approve-booking-hero-slides-with-the-existing-home-card-photo-component-single-a.md

#### 2026-12-12T08-47-45: APPROVE: booking hero slides with the existing home-card photo component; single and empty galleries stay still.
**By:** Danny
**What:** APPROVE: booking hero slides with the existing home-card photo component; single and empty galleries stay still.
**References:** Linus, apps/web/src/app/shows/[showId]/page.tsx, apps/web/src/components/event-card-photos.tsx
**Why:** Verdict: APPROVE

Request: on the web show-detail page, slide photos the same way home event cards do when a show has more than one image; one image stays still. Local dev only. Do not change mobile, API, admin, the home-card interval, or the upcoming-events scrollbar. Do not commit.

Recorded decision (2026-12-11): mediaUrls drives the gallery; imageUrl/coverImageUrl/mediaUrl are the single-photo fallback. Two or more photos translate every INTERVAL_MS 1000, translateX, 400ms ease-out, loop by cloning the first slide, pause while document.visibilityState is hidden, and show only the first photo under prefers-reduced-motion.

Evidence:
- Uncommitted. git status shows apps/web/src/app/shows/[showId]/page.tsx modified and unstaged. HEAD is 6a5adce (unrelated). No commit of this change. Product diff is only that page (+13/-4). .squad/agents/linus/history.md is also dirty and was excluded.
- page.tsx showPhotos (lines 26-32) maps mediaUrls through mediaSrc and drops empty URLs. A non-empty gallery is passed through, including a single photo. An empty or missing gallery returns one still image: mediaSrc(imageUrl ?? coverImageUrl ?? mediaUrl, "/figma/upcoming-main.png"). mediaSrc returns that placeholder when no URL is set (api.ts lines 88-92), so an empty show renders the placeholder and does not slide.
- The photo well (lines 124-126) is relative min-h-[480px] overflow-hidden. EventCardPhotos is absolute inset-0 (event-card-photos.tsx lines 78-81). With only out-of-flow children, the used height is the 480px minimum, so the well does not collapse. Slides are absolute inset-0 size-full object-cover (lines 84-89) and cover that box.
- Sliding is the unchanged home-card component: count > 1 and not reduced motion (line 27); INTERVAL_MS 1000 and SLIDE_MS 400 ease-out translateX (lines 5-6, 91-92); first slide cloned (line 28); visibility pause (lines 37-57); reduced motion keeps the first photo (lines 27-28). A single photo sets sliding false and stays still. EventCardPhotos and apps/web/src/app/page.tsx are not in the diff, so the home-card interval and upcoming-events-scroll are untouched.
- The right column (title through Book Your Ticket!, lines 127-172) and Elsewhere in the state (lines 175-220, still a single img per card) are outside the diff. No mobile, API, or admin files changed.

Advisory (not required): because the slides are out of flow, the well stays at the previous 480px minimum and no longer grows with a taller intrinsic image the way the old in-flow img could. The request and the decision do not require that growth; photos still cover the well.

---

### 2026-12-12 — Basher: Web carousel is already on origin/main; Deploy succeeded. No second push

- **From:** Basher (Platform Dev)
- **Status:** recorded
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/basher-web-carousel-is-already-on-origin-main-deploy-succeeded-no-second-push.md

#### 2026-12-12T09-52-54: Web carousel is already on origin/main; Deploy succeeded. No second push.
**By:** Basher
**What:** Web carousel is already on origin/main; Deploy succeeded. No second push.
**References:** e99a6c3, 949580e, c7515ff, 753b403, 6a5adce
**Why:** Fetched origin. The brief assumed origin/main was e460373 without apps/web/src/components/event-card-photos.tsx. ls-remote shows refs/heads/main is c7515ff535c0a3095fe733fc52e6ed57cd670abf (Merge pull request #10, 2026-12-12T14:24:58+05:30). That history already contains e99a6c3 (EventCardPhotos, home cards, scrollbar) and 949580e (show-detail hero uses EventCardPhotos). git grep on origin/main confirms the component and apps/web/src/app/shows/[showId]/page.tsx usage. It also already contains mobile commits 753b403 and 6a5adce via PR #9 and PR #10. Did not cherry-pick again, did not merge fix/mobile-showtime-account-ui again, and did not force-push to strip mobile. Primary checkout stayed on fix/mobile-showtime-account-ui at 949580e. Deploy workflow (.github/workflows/deploy.yml, push to main) run 48954816249 for c7515ff completed success: https://github.com/tradernimble/bobal-online/actions/runs/48954816249

---

### 2026-12-12 — Linus: Multi-photo carousels always slide, including under reduced motion

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/linus-multi-photo-carousels-always-slide-including-under-reduced-motion.md

#### 2026-12-12T10-17-45: Multi-photo carousels always slide, including under reduced motion
**By:** Linus
**What:** Multi-photo carousels always slide, including under reduced motion
**References:** Linus, apps/web/src/components/event-card-photos.tsx, apps/web/src/app/globals.css, 2026-12-11 home event-card carousel
**Why:** Replaces the 2026-12-11 rule that prefers-reduced-motion keeps only the first photo.

When a show has two or more catalog photos, home event cards and the booking hero auto-advance every INTERVAL_MS 1000 (translateX, 400ms ease-out, loop by cloning the first slide, pause while document.visibilityState is hidden). A single photo stays still. EventCardPhotos does not read prefers-reduced-motion.

The site-wide reduced-motion rule in globals.css still sets transition-duration to .01ms. Only images inside .event-card-photos are exempt (400ms), so the slide still runs on a reduced-motion machine. No API, admin, or mobile change.

---

### 2026-12-12 — Linus: Photo carousel interval stays 3 seconds while always sliding

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/linus-photo-carousel-interval-stays-3-seconds-while-always-sliding.md

#### 2026-12-12T10-23-36: Photo carousel interval stays 3 seconds while always sliding
**By:** Linus
**What:** Photo carousel interval stays 3 seconds while always sliding
**References:** Linus, apps/web/src/components/event-card-photos.tsx, 8c98975
**Why:** Corrects the interval in the 2026-12-12 always-slide decision. origin/main and the live site already advance every 3 seconds (INTERVAL_MS 3000). Multi-photo home cards and the booking hero still always auto-advance when count > 1, including under prefers-reduced-motion. The .event-card-photos 400ms exemption stays. A single photo stays still.

---

### 2026-12-12 — Danny: APPROVE Linus photo carousel always slides under reduced motion at 3000ms (8c98975, 89762fd)

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/danny-approve-linus-photo-carousel-always-slides-under-reduced-motion-at-3000ms-8c9897.md

#### 2026-12-12T10-26-46: APPROVE Linus photo carousel always slides under reduced motion at 3000ms (8c98975, 89762fd).
**By:** Danny
**What:** APPROVE Linus photo carousel always slides under reduced motion at 3000ms (8c98975, 89762fd).
**References:** Linus, 8c98975, 89762fd, origin/fix/photo-carousel-always-slide
**Why:** Verdict: APPROVE. Branch origin/fix/photo-carousel-always-slide (commits 8c98975, 89762fd). Diff origin/main...origin/fix/photo-carousel-always-slide. Not merged.

Request supersedes the 2026-12-11 home-carousel and 2026-12-12 show-detail decisions that kept the first photo still under prefers-reduced-motion and advanced every 1 second. Those two rules are replaced for the shared EventCardPhotos carousel only. The upcoming-events scrollbar decision is unchanged.

1. Two or more photos always auto-advance; one stays still. apps/web/src/components/event-card-photos.tsx sets sliding = count > 1 and drops the prefers-reduced-motion subscription. The interval effect returns immediately when !sliding. A single photo keeps active at 0 and transition "none". Home (apps/web/src/app/page.tsx) and the booking hero (apps/web/src/app/shows/[showId]/page.tsx) already render EventCardPhotos on origin/main; neither file is in the diff, so both get the change.

2. Interval stays 3000ms. Tip and origin/main both set INTERVAL_MS = 3000. 8c98975 had set 1000; 89762fd restored 3000. The three-dot diff does not leave the interval at 1000.

3. Slide stays translateX at 400ms and still runs under reduced motion. The img style is transform translateX with transition transform ${SLIDE_MS}ms ease-out (SLIDE_MS = 400). apps/web/src/app/globals.css keeps *, *::before, *::after { transition-duration: .01ms !important; } inside @media (prefers-reduced-motion: reduce) and adds only .event-card-photos img { transition-duration: 400ms !important; } in that same block. The transition is on the img, and (0, 1, 1) !important beats the universal selector.

4. No API, admin, or mobile changes. The diff is only apps/web/src/app/globals.css and apps/web/src/components/event-card-photos.tsx.

Advisory (not required): the CSS comment says "Admin galleries"; the class is the customer home card and booking hero.

---

### 2026-12-12 — Basher: Fast-forwarded origin/main to 89762fd so dev.bobal.online will deploy the always-slide carousel. Deploy has not finished

- **From:** Basher (Platform Dev)
- **Status:** recorded
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/basher-fast-forwarded-origin-main-to-89762fd-so-dev-bobal-online-will-deploy-the-always.md

#### 2026-12-12T10-30-59: Fast-forwarded origin/main to 89762fd so dev.bobal.online will deploy the always-slide carousel. Deploy has not finished.
**By:** Basher
**What:** Fast-forwarded origin/main to 89762fd so dev.bobal.online will deploy the always-slide carousel. Deploy has not finished.
**References:** origin/fix/photo-carousel-always-slide, 89762fd9e9d86b80aeb5d7f09faf3790b936003b, https://github.com/tradernimble/bobal-online/actions/runs/48963288574, Danny
**Why:** Danny approved origin/fix/photo-carousel-always-slide at 89762fd9e9d86b80aeb5d7f09faf3790b936003b against origin/main c7515ff535c0a3095fe733fc52e6ed57cd670abf. The diff is only apps/web/src/components/event-card-photos.tsx and apps/web/src/app/globals.css. Multi-photo carousels always slide every 3000ms, including when prefers-reduced-motion is reduce.

Push result: fast-forward, no force. origin/main moved c7515ff..89762fd via `git push origin 89762fd9e9d86b80aeb5d7f09faf3790b936003b:refs/heads/main`. Local checkout stayed on fix/mobile-showtime-account-ui. Local branch main was not moved (it does not track origin/main).

git ls-remote origin refs/heads/main is 89762fd9e9d86b80aeb5d7f09faf3790b936003b. That commit contains `const INTERVAL_MS = 3000` and `const sliding = count > 1` in apps/web/src/components/event-card-photos.tsx.

Workflow: https://github.com/tradernimble/bobal-online/actions/runs/48963288574 (Deploy, push, head SHA 89762fd). Polled four times from 2026-12-12T10:28:39Z through 2026-12-12T10:30:43Z. Run status remained in_progress. Job build-apk was in_progress the whole time (started 2026-12-12T10:28:09Z). The deploy job had not started and has not finished. deploy.yml runs deploy only after build-apk, so https://dev.bobal.online will not update until that job completes. Did not SSH to the VPS.

---

### 2026-12-12 — Basher: Retry assembleDebug once in Deploy so a ~40s runner flake does not skip deploy

- **From:** Basher (Platform Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/basher-retry-assembledebug-once-in-deploy-so-a-40s-runner-flake-does-not-skip-deploy.md

#### 2026-12-12T10-48-35: Retry assembleDebug once in Deploy so a ~40s runner flake does not skip deploy
**By:** Basher
**What:** Retry assembleDebug once in Deploy so a ~40s runner flake does not skip deploy
**References:** .github/workflows/deploy.yml, https://github.com/tradernimble/bobal-online/actions/runs/48964117692
**Why:** The Deploy workflow's Build debug APK step (./gradlew assembleDebug --no-daemon --stacktrace in apps/mobile/android) has been exiting 1 after about 40 seconds on a fresh runner. The same SHA succeeds on rerun (run 48954816249 attempt 1 failed at ~42s on c7515ff; attempt 2 succeeded at ~168s). Run 48964117692 on c8da7ff failed the same way, so later steps were skipped and deploy never ran. The tree difference from the previous green deploy was only .squad/agents/danny/history.md.

Choice: in .github/workflows/deploy.yml only, if the first assembleDebug exits non-zero, print a clear line, sleep 15 seconds, and run it once more. set -euo pipefail stays in effect: the first failure is inside `if !` so it does not abort before the retry; a second failure fails the step. Architectures, signing, debuggableVariants, and the deploy job are unchanged.

This ships on main with a fast-forward push because this app's Deploy workflow runs only on push to main. The Squad npm dev/main branching model does not apply here. No pull request.

---

### 2026-12-12 — Danny: APPROVE: one assembleDebug retry in Deploy after a 15s wait (f54488f).

- **From:** Danny (Lead / Architect)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-12
- **Inbox:** decisions/inbox/danny-approve-one-assembledebug-retry-in-deploy-after-a-15s-wait-f54488f.md

#### 2026-12-12T10-51-37: APPROVE: one assembleDebug retry in Deploy after a 15s wait (f54488f).
**By:** Danny
**What:** APPROVE: one assembleDebug retry in Deploy after a 15s wait (f54488f).
**References:** Basher
**Why:** Verdict: APPROVE.

Artifact: commit f54488f037fdfbb10348584f15894586f3209d0d on origin/main (worktree D:\Nimble\bobal-online\.worktrees\apk-retry). Diff vs c8da7ff is only the Build debug APK step in .github/workflows/deploy.yml.

Request: solve Deploy / build-apk on main at c8da7ff (run 48964117692, job 150599868261), where ./gradlew assembleDebug exited 1 after ~41s and deploy never ran. The same early exit happened on run 48954816249 attempt 1 (~42s) and a fresh attempt 2 succeeded (~168s). The previous green deploy of essentially the same product tree (89762fd) built the APK in ~176s. Logs are admin-only.

The step now runs assembleDebug once, and on non-zero exit prints a clear line, sleeps 15 seconds, and runs assembleDebug once more. set -euo pipefail stays. The first failure is inside `if !`, so the shell does not abort before the retry. A second failure is not conditional, so the step still fails and the deploy job (needs: build-apk) still does not run. chmod +x ./gradlew, working-directory apps/mobile/android, --no-daemon --stacktrace, signing, debuggableVariants, and the deploy job are unchanged.

Decisions held: debug soft-launch stays assembleDebug, JDK 17, copy app-debug.apk to apps/web/public/downloads/bobal.apk, no keystore, debuggableVariants = [] untouched (2026-12-07 APK artifact; 2026-12-11 Danny APPROVE). Basher's 2026-12-12 inbox decision specifies this exact one-retry shape. The committed file matches it.

Advisory (not required): the successful recovery evidence is a fresh Actions attempt on a new runner, not a same-runner retry after 15 seconds. If a future 40s failure is a stuck Gradle lock or a poisoned workspace, this retry may fail the same way. Neither the request nor the recorded decisions require a clean, --stop, or a new runner.

No revision. Author under review: Basher.

---

### 2026-12-19 — Linus: Web profile tickets collapse to one card per event

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/linus-web-profile-tickets-collapse-to-one-card-per-event.md

#### 2026-12-19T02-11-04: Web profile tickets collapse to one card per event
**By:** Linus
**What:** Web profile tickets collapse to one card per event
**References:** account-tickets, Basher
**Why:** ### 2026-12-19: Profile tickets show one card per event
**By:** Linus
**What:** On `/account`, confirmed tickets from `GET /bookings/my-tickets` are collapsed by show id (or title if id is missing) so the same event is not listed more than once. Upcoming and Previous sections both stay. If a show has both a past and a future booking, the upcoming booking is the card that remains.
**Why:** Live admin `my-tickets` returned 7 distinct confirmed bookings for Odisha Theatre Showcase, each with its own ticket reference. The user asked that the same event not display multiple times. Trade-off: extra bookings for that event are hidden on the profile list; Admin Bookings still lists every booking.
**API:** No API change required for the duplicate cards. Upcoming was empty because every admin booking on the live API is for 12 Dec 2026, which is already previous as of 19 Dec 2026.

---

### 2026-12-19 — Linus: Profile edit lock, mobile rules, dropdown order, sign-out confirm

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/linus-profile-edit-lock-mobile-rules-dropdown-order-sign-out-confirm.md

#### 2026-12-19T02-11-05: Profile edit lock, mobile rules, dropdown order, sign-out confirm
**By:** Linus
**What:** Profile edit lock, mobile rules, dropdown order, sign-out confirm
**References:** account-profile, account-control
**Why:** ### 2026-12-19: Web profile lock, account menu, and sign-out
**By:** Linus
**What:** Email and mobile on `/account` stay read-only until the matching pencil is used. While editing, mobile must be exactly 10 digits and cannot be one digit repeated. Account menu shows the session user's real name, then Profile, then Admin for admin sessions, then Sign out. Sign out asks "are you want to signout" with Yes and No. No keeps the session. Yes clears the session and lands on home. Applies to customer and admin sessions, including Admin catalog Sign out.
**Why:** User request for both user and admin web sessions.

---

### 2026-12-19 — Danny: APPROVE feat/web-profile-and-tickets profile lock, tickets, menu, sign-out

- **From:** Danny (Lead)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/danny-approve-feat-web-profile-and-tickets-profile-lock-tickets-menu-sign-out.md

#### 2026-12-19T02-18-18: APPROVE feat/web-profile-and-tickets profile lock, tickets, menu, sign-out
**By:** Danny
**What:** APPROVE feat/web-profile-and-tickets profile lock, tickets, menu, sign-out
**References:** Linus, feat/web-profile-and-tickets, account-profile, account-tickets, account-control
**Why:** APPROVE Linus worktree change on feat/web-profile-and-tickets (uncommitted). Reviewer: Danny. Revision owner: N/A.

Ticket reading: the controlling instruction is that the same event must not render as repeated cards. Image 2 and the coordinator brief treat the duplicate Odisha Theatre Showcase cards as one event. "Each distinct ticket/booking should appear once" is read as: do not double-render the same booking. Distinct bookings for one show collapse to one card. Trade-off: extra ticket references for that show are hidden on /account; Admin Bookings still lists every booking.

Checklist:
1. Profile edit lock + mobile rules: PASS. /account email and mobile start readonly; pencils unlock each field. Username stays text. Invalid 10-digit and repeated-digit mobiles rejected for admin and a customer session.
2. Admin tickets: PASS. Live admin my-tickets returned 7 confirmed Odisha Theatre Showcase bookings, all ending 12 Dec 2026; UI showed one Previous card and Upcoming empty. Upcoming and Previous sections both remain. Future tickets would classify as upcoming via isPreviousTicket.
3. Admin menu: PASS. Live admin name is Bobal Admin. Order: name, Profile, Admin, Sign out.
4. Sign-out: PASS. Confirm copy "are you want to signout" with Yes/No. No keeps session. Yes clears session, lands on /, profile and tickets gone. Verified for admin header, admin catalog, and customer header.

Independent browser check: worktree Next on localhost:3002 with DEV_API_PROXY to the live DEV API. Live https://dev.bobal.online was not used as the implementation under review.

Advisories: uncommitted work is not on the live site; no live upcoming admin ticket existed to screenshot; Next issue overlay remained; tsconfig.tsbuildinfo is a build artifact.

---

### 2026-12-19 — Basher: Live DEV API: admin name is stored as Bobal Admin; admin has no future tickets

- **From:** Basher (Platform Dev)
- **Status:** recorded
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/basher-live-dev-api-admin-name-is-stored-as-bobal-admin-admin-has-no-future-tickets.md

#### 2026-12-19T02-46-48: Live DEV API: admin name is stored as Bobal Admin; admin has no future tickets
**By:** Basher
**What:** Live DEV API: admin name is stored as Bobal Admin; admin has no future tickets
**References:** Basher, Linus, account-profile, account-tickets
**Why:** Investigated live https://dev.bobal.online/api/v1 on 2026-12-19. No product code changed.

Admin display name: POST /auth/login and GET /auth/me both return user.name = "Bobal Admin". Public user fields are id, name, email, mobile, role. No username/displayName/fullName/firstName/lastName. User entity stores name. PATCH /auth/me accepts email and mobile only; name is stored but not updatable. Prior 2026-12-16 note "name is not stored" is inaccurate: name is stored and returned; PATCH does not persist name changes. No real person name exists on the admin user row. One admin booking has attendeeName asha; that is a ticket attendee, not the account name.

Upcoming tickets: GET /bookings/my-tickets for the seeded admin returned 7 confirmed bookings, all Odisha Theatre Showcase, startsAt 2026-12-12T12:34:19.501Z, endsAt 2026-12-12T14:34:19.501Z. Website rule classifies all 7 as previous vs 2026-12-19. my-tickets is not date-filtered; it returns confirmed bookings for the caller only. Admin has zero bookings starting or ending on/after 19 Dec 2026. Catalog has movie testing on 20 Dec and magic show on 23 Dec. Those future confirmed bookings belong to another customer, visible on GET /admin/bookings, not on admin my-tickets.

Root cause for empty Upcoming: data (admin holds no future tickets), not an API date filter and not a UI hide of future my-tickets rows. No API contract change required for either complaint unless product wants catalog events on /account or an editable user name.

Side finding: live GET /admin/bookings returns nested user.passwordHash and refreshTokenHash. Current main listBookings spreads the joined user entity. Do not copy those values into squad files.

---

### 2026-12-19 — Linus: Public sign-in form keeps a 16px gap between password and Sign in

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/linus-public-sign-in-form-keeps-a-16px-gap-between-password-and-sign-in.md

#### 2026-12-19T02-50-33: Public sign-in form keeps a 16px gap between password and Sign in
**By:** Linus
**What:** Public sign-in form keeps a 16px gap between password and Sign in
**References:** Linus, signin, auth-form
**Why:** The public sign-in and sign-up forms share AuthForm and .stacked-form. The password field and submit button were touching (measured gap 0 on https://dev.bobal.online/signin). apps/web/src/app/globals.css now sets .auth-card .stacked-form > .form-submit { margin-top: 16px } and a 12px top margin on the stacked-form error. Desktop 1280 and mobile 390 both measured a 16px gap on the local worktree. Profile Save is unchanged because that button is not a direct child of .stacked-form.

---

### 2026-12-19 — Linus: Live admin display name is Bobal Admin; no other person name in the API

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/linus-live-admin-display-name-is-bobal-admin-no-other-person-name-in-the-api.md

#### 2026-12-19T02-50-34: Live admin display name is Bobal Admin; no other person name in the API
**By:** Linus
**What:** Live admin display name is Bobal Admin; no other person name in the API
**References:** Linus, account-control, Basher
**Why:** Account menu already shows session.user.name, then Profile, then Admin, then Sign out. Live POST /auth/login and GET /auth/me for the seeded admin return user fields id, name, email, mobile, role. name is literally Bobal Admin. JWT payload has sub, email, role and no name. User table has a single name column. Admin bookings list attendee names for other people, which are not the admin display name. No real person name exists in the live profile/session, so the menu still shows Bobal Admin. Do not invent a substitute name.

---

### 2026-12-19 — Linus: Account Upcoming shows catalog events when the user has no future bookings

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/linus-account-upcoming-shows-catalog-events-when-the-user-has-no-future-bookings.md

#### 2026-12-19T02-50-36: Account Upcoming shows catalog events when the user has no future bookings
**By:** Linus
**What:** Account Upcoming shows catalog events when the user has no future bookings
**References:** Linus, account-tickets, Basher
**Why:** Live admin GET /bookings/my-tickets returned 7 confirmed Odisha Theatre Showcase bookings, all ending 12 Dec 2026, so personal Upcoming was correctly empty on 19 Dec 2026. Live catalog still has movie testing on 20 Dec 2026 and magic show on 23 Dec 2026. Classification of UTC wall-clock end vs Asia/Kolkata was not hiding those future dates. Product request: upcoming events must display. On /account, if the signed-in user has no upcoming personal bookings, Upcoming lists upcoming catalog shows for the current city and keeps the Upcoming heading. Previous remains the user's past bookings, still collapsed to one card per event. Personal upcoming bookings still take priority when they exist. Shared tickets view applies to admin and customer sessions. No API change.

---

### 2026-12-19 — Danny: APPROVE feat/public-dev-signin-name-tickets sign-in gap, admin name, upcoming events

- **From:** Danny (Lead)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/danny-approve-feat-public-dev-signin-name-tickets-sign-in-gap-admin-name-upcoming-even.md

#### 2026-12-19T02-56-30: APPROVE feat/public-dev-signin-name-tickets sign-in gap, admin name, upcoming events
**By:** Danny
**What:** APPROVE feat/public-dev-signin-name-tickets sign-in gap, admin name, upcoming events
**References:** Linus, feat/public-dev-signin-name-tickets, signin, account-control, account-tickets
**Why:** APPROVE Linus uncommitted work on feat/public-dev-signin-name-tickets in D:\Nimble\bobal-online\.worktrees\public-dev-fixes (origin/main a868b5a). Reviewer: Danny. Revision owner: N/A.

Request: public DEV sign-in gap, admin display name, and upcoming tickets/events. Judged against that request and recorded decisions: account menu is session real name then Profile, Admin, Sign out; tickets collapse to one card per event with Upcoming and Previous kept; previous classification uses UTC wall clock vs Asia/Kolkata.

Checklist:
1. Sign-in gap: PASS. apps/web/src/app/globals.css sets .auth-card .stacked-form > .form-submit { margin-top: 16px }. AuthForm Sign in is a direct child of .stacked-form. Measured gap 16px at 1280 and 390 on local worktree. Sign-up shares AuthForm; Create account gap also 16px. Profile Save stays nested, so the lock UI is unchanged.
2. Admin name: PASS. Live POST /auth/login and GET /auth/me return user keys id, name, email, mobile, role. name is literally Bobal Admin. No username/displayName/fullName. Menu still shows session.user.name. Worktree UI order: Bobal Admin, Profile, Admin, Sign out. No fake name invented.
3. Upcoming tickets/events: PASS. Live admin my-tickets: 7 confirmed Odisha Theatre Showcase, all ending 12 Dec 2026; my-tickets is not date-filtered. Classification of those rows as previous is correct on 19 Dec 2026. No personal future booking exists to hide. When personal upcoming is empty, /account Upcoming lists live catalog future shows for the current city: movie testing Sunday 20 December and magic show Wednesday 23 December. Previous still shows one collapsed Odisha card. Personal upcoming tickets still take priority in code; check-upcoming-tickets.mjs passed, including collapse keeping a future booking when the same show also has a past one. Showing catalog events matches the user's insistence that upcoming events display when the admin has no future bookings.

Independent evidence: git diff vs origin/main is globals.css, account/page.tsx, account-tickets.tsx, plus untracked ticket-groups.ts and check-upcoming-tickets.mjs. next.config.ts proxy rewrite is not in the change. Typecheck passed. Worktree Next on localhost:3004 against live DEV API via a local review proxy. Live https://dev.bobal.online was not used as the implementation under review.

Constraints kept: profile email/mobile start readonly; ticket collapse remains; sign-out still asks "are you want to signout" with Yes/No; No keeps the session.

Advisories: catalog fallback cards are events, not personal bookings; any signed-in user with no upcoming personal tickets sees the same catalog fallback; homepage Upcoming Events still lists past catalog shows; Next hydration overlay points at SiteHeader category links in site-chrome.tsx, outside this diff; tsconfig.tsbuildinfo became dirty from local typecheck/dev and must stay uncommitted; work is uncommitted and not deployed.

No revision.

---

### 2026-12-19 — Basher: Shipped public-dev sign-in gap and upcoming catalog events to main

- **From:** Basher (Platform Dev)
- **Status:** recorded
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/basher-shipped-public-dev-sign-in-gap-and-upcoming-catalog-events-to-main.md

#### 2026-12-19T02-58-02: Shipped public-dev sign-in gap and upcoming catalog events to main
**By:** Basher
**What:** Shipped public-dev sign-in gap and upcoming catalog events to main
**References:** Basher, Danny, feat/public-dev-signin-name-tickets
**Why:** Committed reviewed files on feat/public-dev-signin-name-tickets as 2851739513eb1e32eac8c068c06ca9c5cb725e6d. Fast-forwarded main a868b5a..2851739 and pushed origin main. origin/main equals 2851739513eb1e32eac8c068c06ca9c5cb725e6d. Files: apps/web/src/app/globals.css, apps/web/src/app/account/page.tsx, apps/web/src/components/account-tickets.tsx, apps/web/src/lib/ticket-groups.ts, apps/web/scripts/check-upcoming-tickets.mjs. Left uncommitted: apps/web/tsconfig.tsbuildinfo in the worktree; .squad and .worktrees on the main checkout. Deploy run https://github.com/tradernimble/bobal-online/actions/runs/50434711324 was in_progress at ship time. Danny APPROVED; Rai Yellow advisory. User authorized merge to main and push.

---


### 2026-12-19 — Danny: Public-site verification after deploy 28517395: sign-in gap, account name, upcoming tickets PASS

- **From:** Danny (Lead)
- **Status:** accepted (PASS)
- **Date:** 2026-12-19
- **Inbox:** decisions/inbox/danny-public-site-verification-after-deploy-28517395-sign-in-gap-account-name-upcoming.md

#### 2026-12-19T03-13-53: Public-site verification after deploy 28517395: sign-in gap, account name, upcoming tickets PASS
**By:** Danny
**What:** Public-site verification after deploy 28517395: sign-in gap, account name, upcoming tickets PASS
**References:** https://dev.bobal.online, 2851739513eb1e32eac8c068c06ca9c5cb725e6d, https://github.com/tradernimble/bobal-online/actions/runs/50434711324
**Why:** Independent public-site check on https://dev.bobal.online after deploy SHA 2851739513eb1e32eac8c068c06ca9c5cb725e6d (Actions run 50434711324, conclusion success). No product code edited. No commit.

1. Sign-in gap — PASS
URL: https://dev.bobal.online/signin
Desktop CDP innerWidth 1280: password bottom 404.80, Sign in top 420.80, gap 16px, button margin-top 16px.
Mobile CDP innerWidth 390: password bottom 388.80 (later 375.80 after scroll), Sign in top 404.80 (later 391.80), gap 16px, margin-top 16px.
Visible gap on desktop and mobile screenshots. Old flush layout did not appear after cache-bust query.

2. Account dropdown name and order — PASS
Signed in as seeded admin. First menu item displayed exactly: Bobal Admin.
Authenticated GET https://dev.bobal.online/api/v1/auth/me returned 200 with name Bobal Admin, email admin@bobal.local, role admin. Displayed name matches stored name.
Menu order: Bobal Admin, Profile, Admin, Sign out.

3. Profile /account tickets — PASS
URL: https://dev.bobal.online/account
Upcoming:
- movie testing, jayadev vihar, Sunday, 20 December · 5:00 pm – 10:00 pm, View event
- magic show, Rabindra mandap, Wednesday, 23 December · 7:00 pm – 10:00 pm, View event
Previous:
- Odisha Theatre Showcase, Ravindra Mandap, Saturday, 12 December · 12:34 pm – 2:34 pm, Orchestra · Qty 1 · ₹200, Ticket reference BOBAL-7196052C
Upcoming did not say No upcoming bookings. Homepage catalog also listed movie testing on 20th December and magic show on 23rd December.

Sign-out confirm: dialog text "are you want to signout" with No / Yes. No kept the session on /account. Yes signed out; header showed Sign in and local session was cleared.

Verdict: all three required items PASS on the public site.

---

### 2026-12-24 — Basher: DEV Theatres listing images fail because the category page never requests catalog covers; /uploads/ and catalog fields are healthy. Booking mobile allows 10-15 digits and does not reject repeated digits.

- **From:** Basher (Platform Dev)
- **Status:** recorded
- **Date:** 2026-12-24
- **Inbox:** decisions/inbox/basher-dev-theatres-listing-images-fail-because-the-category-page-never-requests-catalo.md

#### 2026-12-24T11-15-29: DEV Theatres listing images fail because the category page never requests catalog covers; /uploads/ and catalog fields are healthy. Booking mobile allows 10-15 digits and does not reject repeated digits.
**By:** Basher
**What:** DEV Theatres listing images fail because the category page never requests catalog covers; /uploads/ and catalog fields are healthy. Booking mobile allows 10-15 digits and does not reject repeated digits.
**References:** Linus, Rusty, https://dev.bobal.online/category/theatres, apps/web/src/app/category/[category]/page.tsx, apps/api/src/bookings/dto/create-booking.dto.ts
**Why:** ### 2026-12-24: DEV Theatres images and booking mobile diagnosis
**By:** Basher
**What:** Live DEV Theatres listing at `/category/theatres` shows gray placeholders (`Experience image` / `Image unavailable`) because `apps/web/src/app/category/[category]/page.tsx` never emits an `<img>` or `/uploads/` URL. Catalog `GET /api/v1/catalog/shows?category=theatres&city=Bhubaneswar` returns `mediaUrl`/`mediaUrls`/`imageUrl`/`coverImageUrl` for 8 of 10 published theatre shows. All 20 catalog upload URLs return HTTP 200 with image/jpeg or image/png. Home and show-detail already request those same `https://dev.bobal.online/uploads/<file>` covers successfully. Two shows have empty image fields: Odisha Theatre Showcase and Browser Vendor Show 20261220. Root-cause class: frontend. Linus owns the listing UI.
**Booking mobile:** `CreateBookingDto.attendeeMobile` is `@Matches(/^\+?[0-9]{10,15}$/)`. Live checkout input is `type=tel` + `required` with no maxLength/pattern. A 12-digit value such as `7894561230748` satisfies the API regex. Booking create does not require exactly 10 digits and does not reject repeated digits. Profile UI (`profileMobileError`) is a separate 10-digit + repeated-digit check and is not used on checkout.
**Why:** User reported missing Theatres images and booking not checking mobile length. Diagnosis only; no product, deploy, or VPS change.
**References:** Linus, Rusty, catalog `/uploads/` decision 2026-12-11

---

### 2026-12-24 — Linus: Theatres listing cards render catalog photos; checkout mobile errors use enter valid number

- **From:** Linus (Frontend Dev)
- **Status:** accepted (Danny APPROVE)
- **Date:** 2026-12-24
- **Inbox:** decisions/inbox/linus-theatres-listing-cards-render-catalog-photos-checkout-mobile-errors-use-enter-va.md

#### 2026-12-24T11-22-00: Theatres listing cards render catalog photos; checkout mobile errors use enter valid number
**By:** Linus
**What:** Theatres listing cards render catalog photos; checkout mobile errors use enter valid number
**References:** Linus, checkout, theatres
**Why:** ### 2026-12-24T16:41:00+05:30: Theatres listing photos and booking mobile copy
**By:** Linus
**What:** Public category listing cards render the first catalog `mediaUrls` photo, then `imageUrl` / `coverImageUrl` / `mediaUrl`, through the existing `/uploads/` URL helper. Placeholder text stays only when the show has no image. Checkout mobile uses the same 10-digit and repeated-digit rules as profile, with the customer error copy exactly `enter valid number`, and blocks Hold tickets / Confirm Payment while invalid.
**Why:** Live DEV Theatres cards never painted catalog photos, and booking accepted values such as 13-digit and repeated-digit mobiles. Public cover URLs stay `https://dev.bobal.online/uploads/<file>`.
**References:** category listing, checkout 296:1198, show cover uploads decision

---

### 2026-12-24 — Danny: APPROVE theatres listing catalog photos and checkout mobile enter valid number

- **From:** Danny (Lead)
- **Status:** accepted (APPROVE)
- **Date:** 2026-12-24
- **Inbox:** decisions/inbox/danny-approve-theatres-listing-catalog-photos-and-checkout-mobile-enter-valid-number.md

#### 2026-12-24T11-28-19: APPROVE theatres listing catalog photos and checkout mobile enter valid number
**By:** Danny
**What:** APPROVE theatres listing catalog photos and checkout mobile enter valid number
**References:** Linus, Basher, feat/public-dev-theaters-images-mobile, category listing, checkout
**Why:** APPROVE Linus uncommitted work on feat/public-dev-theaters-images-mobile in .worktrees/theaters-mobile-dev (from origin/main 13ab842). Reviewer: Danny. Revision owner: N/A.

Checklist:
1. Theatres listing images: PASS. Worktree Next on localhost:3004 with NEXT_PUBLIC_API_URL=https://dev.bobal.online/api/v1. /category/theatres rendered 8 real <img> covers at https://dev.bobal.online/uploads/<file> with naturalWidth > 0. Odisha Theatre Showcase and Browser Vendor Show 20261220 stayed Image unavailable because catalog media fields are empty. Placeholder Experience image is gone for shows that have media.
2. Booking mobile: PASS. Checkout for Testing rejected 7894561230748, 9-digit, 11-digit, and 9999999999 with exactly enter valid number; Hold tickets stayed disabled and could not be clicked. Valid 9876543210 cleared the error and enabled Hold tickets. Did not complete a live booking.
3. Home cards and show-detail photos: PASS. Home EventCardPhotos still loaded catalog /uploads/ covers. Testing show-detail photo well loaded the catalog cover. Odisha empty gallery still falls back to /figma/upcoming-main.png.
4. Tests: PASS. pnpm --filter @bobal/web test: 16 pass, including bookingMobileError cases.

Recorded decisions held: public cover URLs stay https://dev.bobal.online/uploads/<file>; show-detail empty gallery fallback unchanged; this is a bugfix, not a redesign.

Advisories: work is uncommitted and live https://dev.bobal.online/category/theatres still shows Experience image / Image unavailable until deploy. Checkout SiteHeader hydration overlay is pre-existing in site-chrome.tsx. API attendeeMobile still allows 10-15 digits; the requested fix is the client check. Hold tickets starts disabled while mobile is empty.

---


### 2026-12-24 — Basher: Shipped theatres listing photos and checkout enter valid number to DEV

- **From:** Basher (Platform Dev)
- **Status:** recorded
- **Date:** 2026-12-24
- **Inbox:** decisions/inbox/basher-shipped-theatres-listing-photos-and-checkout-enter-valid-number-to-dev.md

#### 2026-12-24T12-18-14: Shipped theatres listing photos and checkout enter valid number to DEV
**By:** Basher
**What:** Shipped theatres listing photos and checkout enter valid number to DEV
**References:** Danny, Linus, Rai, feat/public-dev-theaters-images-mobile, https://dev.bobal.online/category/theatres, 3e201770fb810907e0d65ba6e9eec24ab575ec2f
**Why:** ### 2026-12-24: Shipped theatres listing photos and checkout enter valid number to DEV
**By:** Basher
**What:** Committed Danny-approved worktree fixes as 3e201770fb810907e0d65ba6e9eec24ab575ec2f, fast-forwarded main, and pushed origin main. Deploy run https://github.com/tradernimble/bobal-online/actions/runs/51582050542 succeeded. Live /category/theatres now renders catalog /uploads/ photos on cards that have media. Live checkout JS includes enter valid number.
**Why:** User asked to put the approved Theatres image and checkout mobile fixes on DEV. Rai Yellow advisory kept: API still allows 10-15 digits; this ship did not change the API.
**References:** Danny, Linus, Rai, feat/public-dev-theaters-images-mobile, https://dev.bobal.online/category/theatres, 3e201770fb810907e0d65ba6e9eec24ab575ec2f

---

## Governance

- All meaningful changes require team consensus
- Document architectural decisions here
- Keep history focused on work, decisions focused on direction
