# Tasks

## 1. Tailwind setup

- [x] 1.1 Add Tailwind CSS + PostCSS for Next 15 in `apps/web` and verify `pnpm --filter @bobal/web dev` starts without CSS build errors
- [x] 1.2 Define Bobal theme tokens (teal `#014142`, orange `#fb620f`, Poppins, content max-width/padding) and verify utilities resolve in a smoke class on the root layout

## 2. Shared chrome

- [x] 2.1 Rebuild `SiteHeader` / `SiteFooter` / account Sign in with Tailwind; verify at ≥1280px logo, search, city, and Sign in sit on one row without clipping
- [x] 2.2 Constrain header icons (search, map pin, chevron) to fixed control sizes; verify icons do not stretch with parent height

## 3. Home (Figma `296:444`)

- [x] 3.1 Pull or reuse Figma Home screenshot/context for `296:444`, then rebuild Home hero + dots in Tailwind; verify desktop layout matches the frame hierarchy and copy
- [x] 3.2 Rebuild Upcoming Events (side + featured card) in Tailwind with stable row height; verify featured meta icons stay ~22px and cards align
- [x] 3.3 Rebuild category row, Elsewhere grid, and light/tint section backgrounds in Tailwind; verify five category cards and four elsewhere cards align on desktop and stack under 768px

## 4. Theater and Checkout

- [x] 4.1 Pull or reuse Figma Theater context for `296:814`, rebuild show detail in Tailwind; verify media/meta/CTA hierarchy matches the frame
- [x] 4.2 Pull or reuse Figma Checkout context for `296:1198`, rebuild checkout form/summary in Tailwind; verify fee lines and Razorpay entry (no custom card/UPI fields)

## 5. Cleanup and integration

- [x] 5.1 Remove unused `.figma-*` CSS once screens no longer reference it; verify `pnpm --filter @bobal/web typecheck` and `build` succeed
- [ ] 5.2 Spot-check Home, Theater, and Checkout at ~1440px and ~390px against Figma screenshots; verify no header clipping, stretched icons, or broken section order

## Workflow follow-up

- Archive this change after review is satisfied.
- Consider archiving/syncing `build-bobal-booking-platform` so main `openspec/specs/` includes shared capabilities.

## Squad assignment (2026-12-05)

| Tasks | Owner | Role |
|-------|--------|------|
| 1.1–1.2 Tailwind setup | Linus | Frontend Dev |
| 2.1–2.2 Shared chrome | Linus | Frontend Dev |
| 3.1–3.3 Home (Figma `296:444`) | Linus | Frontend Dev |
| 4.1–4.2 Theater + Checkout | Linus | Frontend Dev |
| 5.1–5.2 Cleanup + visual spot-check | Linus | Frontend Dev |
| Archive this change after review | Danny | Lead |
| Archive/sync `build-bobal-booking-platform` | Danny | Lead |

Per routing: UI/components → Linus; architecture/decisions/archive → Danny. Reviewer gate on Linus’s code: Danny (or Rai if RAI check requested).
