# Design

## Context

See proposal.md — Why. `apps/web` is Next.js 15 App Router with hand-written `.figma-*` CSS in `globals.css` and no Tailwind today. Figma file `6Pm3ybwH6fDEZuKgD7dPWW` remains the visual source (Home `296:444`, Theater `296:814`, Checkout `296:1198`). Brand tokens already exist in `@bobal/shared` / CSS variables (`#014142`, `#fb620f`, Poppins).

## Goals / Non-Goals

**Goals:**
- Introduce Tailwind into `apps/web` with a theme mapped to Bobal Figma tokens
- Rebuild customer chrome + Home/Theater/Checkout layouts in Tailwind so spacing/alignment bugs (header overflow, stretched SVG icons, uneven grids) are fixed at the utility level
- Keep Figma copy, section order, and assets; Razorpay remains the payment-entry exception

**Non-Goals:**
- Redesigning the product or changing booking/payment APIs
- Migrating Expo mobile UI to NativeWind in this change
- Pixel-perfect admin/auth redesign beyond shared header/footer reuse
- Archiving `build-bobal-booking-platform` (separate follow-up)

## Decisions

1. **Tailwind v4 via `@tailwindcss/postcss` (Next 15)**  
   Use the current Tailwind PostCSS pipeline for App Router rather than a legacy `tailwind.config.js`-only v3 setup.  
   *Alternatives considered:* keep custom CSS (rejected — alignment bugs recur); CSS Modules only (rejected — slower for grid/spacing consistency).

2. **Theme tokens in CSS `@theme` / Tailwind config**  
   Map `--color-bobal-teal`, `--color-bobal-orange`, fonts, radii, and content max-width (~1600px / ~7% side padding) so utilities stay Figma-aligned.  
   *Alternatives considered:* arbitrary values everywhere (rejected — drift); keep dual `.figma-*` + Tailwind (temporary only during migration).

3. **Incremental screen migration, then delete dead CSS**  
   Order: install → theme → `site-chrome` → Home → Theater → Checkout/confirmation → purge unused `.figma-*` rules. Shared chrome first reduces thrash.  
   *Alternatives considered:* big-bang rewrite of all pages (higher regression risk).

4. **Icons: constrained wrappers, not raw Figma SVG `overflow:visible` sizing**  
   Wrap exported SVGs in fixed `size-*` containers (or inline SVG with explicit box) so parent `img { height: 100% }` rules cannot stretch them.  
   *Alternatives considered:* emoji/unicode icons (rejected — less Figma-faithful).

5. **Verify against Figma MCP screenshots**  
   After each screen, compare desktop (~1440) and mobile (~390) renders to the Figma node screenshot before marking the task done.

## Risks / Trade-offs

- [Tailwind adds build tooling complexity] → Pin versions; verify `next build` in tasks  
- [Dual CSS during migration causes conflicts] → Prefer Tailwind utilities; delete conflicting `.figma-*` selectors as each screen lands  
- [Figma absolute prototype ≠ responsive flex] → Translate to flex/grid with max-width containers; do not ship absolute layout  
- [Large raster assets slow Home] → Keep existing `/public/figma` assets; optional later optimization out of scope  

## Migration Plan

1. Add Tailwind deps + PostCSS; import in `globals.css`; confirm `next dev`  
2. Migrate chrome + Home; visual check vs `296:444`  
3. Migrate Theater + Checkout; visual check vs `296:814` / `296:1198`  
4. Remove obsolete `.figma-*` CSS; run typecheck/build  
5. Rollback: revert the web package/CSS commits; no DB or API rollback needed  

## Open Questions

- Whether to archive/sync `build-bobal-booking-platform` before or after this change lands (does not block implementation)
