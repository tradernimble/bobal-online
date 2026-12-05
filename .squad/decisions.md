# Squad Decisions

## Active Decisions

- **Linus customer UI must use Figma MCP:** Customer-facing UI work for Home (`296:444`), Theater details (`296:814`), and Checkout (`296:1198`) must retrieve design context or screenshots with Figma MCP before implementation. Brand placeholders are not visual acceptance if Figma MCP is unavailable.
- **Web brand tokens:** Web UI uses canonical teal, orange, yellow, cream, and ink tokens from `@bobal/shared/brand.css`, with short compatibility aliases retained.
- **API implementation conventions:** Monetary values use integer paise; refresh tokens use server-side hashed rotation with short-lived JWT access tokens; Razorpay signatures/webhooks gate confirmation; notification failures are logged without rolling back confirmed bookings.
- **Mobile API integration:** Expo uses the shared `/api/v1` contract, SecureStore token storage, one refresh retry, Razorpay-hosted payment UI, and the shared confirmed-ticket records.

## Governance

- All meaningful changes require team consensus
- Document architectural decisions here
- Keep history focused on work, decisions focused on direction
