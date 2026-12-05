# Proposal

## Why

Customer web UI currently uses large hand-written CSS classes that drift from Figma spacing, overflow, and icon sizing (header crowding, stretched SVG icons, uneven section grids). Adopting Tailwind with a Figma-token theme makes layout constraints explicit and keeps Home, Theater, and Checkout aligned to the design frames.

## What Changes

- Add Tailwind CSS to `apps/web` (PostCSS + theme tokens for Bobal teal/orange/Poppins)
- Rebuild customer chrome and Figma customer screens (Home `296:444`, Theater `296:814`, Checkout `296:1198`) with Tailwind utility classes instead of the `.figma-*` CSS block
- Fix header/hero/upcoming/category/elsewhere/footer alignments so content width, gaps, and icon sizes match the Figma frames
- Keep Razorpay Checkout as the payment-entry exception (no custom card/UPI fields)
- Leave admin and auth screens functional; restyle only where shared chrome is involved
- Remove or shrink obsolete `.figma-*` rules once screens no longer depend on them

## Capabilities

### New Capabilities
- `web-ui-figma`: Customer-facing Next.js UI must match named Figma frames and be implemented with Tailwind layout tokens so spacing, alignment, and hierarchy stay faithful under responsive widths

### Modified Capabilities
- (none — main `openspec/specs/` is empty; prior Figma UI requirements live only in the completed `build-bobal-booking-platform` change and are restated/extended here)

## Impact

- `apps/web` dependencies (`tailwindcss`, `@tailwindcss/postcss` or equivalent for Next 15)
- `apps/web/src/app/globals.css`, `layout.tsx`, `page.tsx`, `shows/`, `checkout/`, `components/site-chrome.tsx`, related customer components
- No API, mobile, or payment-provider contract changes
