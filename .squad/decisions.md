# Squad Decisions

## Active Decisions

- **Linus customer UI must use Figma MCP:** Customer-facing UI work for Home (`296:444`), Theater details (`296:814`), and Checkout (`296:1198`) must retrieve design context or screenshots with Figma MCP before implementation. Brand placeholders are not visual acceptance if Figma MCP is unavailable.
- **Web brand tokens:** Web UI uses canonical teal (`#014142`), orange (`#fb620f`), yellow, cream, and ink tokens from `@bobal/shared/brand.css`, with short compatibility aliases (`--teal` / `--orange`) retained. Tailwind `@theme` in `apps/web` maps the same tokens for customer UI utilities. (2026-12-05: Linus proposed Figma alignment from prior `#012626` / `#f07842`; Danny accepted.)
- **API implementation conventions:** Monetary values use integer paise; refresh tokens use server-side hashed rotation with short-lived JWT access tokens; Razorpay signatures/webhooks gate confirmation; notification failures are logged without rolling back confirmed bookings.
- **Mobile API integration:** Expo uses the shared `/api/v1` contract, SecureStore token storage, one refresh retry, Razorpay-hosted payment UI, and the shared confirmed-ticket records.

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

## Governance

- All meaningful changes require team consensus
- Document architectural decisions here
- Keep history focused on work, decisions focused on direction
