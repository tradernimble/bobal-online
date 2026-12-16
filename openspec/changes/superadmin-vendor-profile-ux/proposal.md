# Proposal

## Why

Feedback from operators and customers shows gaps in how Bobal is run day to day: venues and cities need to be controlled as master data by a platform owner, vendors need their own login to publish shows, customers need a profile for tickets and account updates, and checkout should not force sign-in before the customer is ready to pay. Closing these gaps unblocks multi-vendor catalog operations and a smoother booking UX.

## What Changes

- Introduce a **superadmin** role (platform owner) that manages venue master data, city master data, and vendor accounts; existing seeded `admin` operators are treated as superadmins for this split.
- Introduce a **vendor** role: superadmin creates the vendor account and shares credentials; the vendor signs in and creates/publishes shows using master **city** and **venue** dropdowns (vendors do not create cities or free-text venues).
- Venue selection when creating/editing a show becomes a **dropdown of existing venues** (not free-text that always inserts a new venue). Superadmin can add/edit venue master records.
- Customer **profile** section: list booked tickets, change mobile number, and change password.
- Login screen UX: password **show/hide eye** control and clearer spacing between the password field and the login button.
- Checkout/payment: do **not** require login on first entry to the payment/checkout screen; when the customer proceeds to pay, check session—if not logged in, complete login (preserving checkout context) and then continue payment.
- **BREAKING** (API/auth): catalog write paths that today allow any `admin` will be split so only superadmin manages cities, venues, and vendors; vendors may create/manage only their own shows (and related showtimes/ticket types).

## Capabilities

### New Capabilities
- `identity/vendor-accounts`: Superadmin creates vendor users, issues credentials for sharing, and vendors authenticate into an operator session scoped to show management.
- `identity/customer-profile`: Authenticated customers view their booked tickets and update mobile number and password.

### Modified Capabilities
- `admin-catalog`: Superadmin vs vendor responsibilities; venue master CRUD; show create/edit must select venue (and city context) from master data dropdowns rather than free-text venue creation.
- `identity/user-auth`: Support `superadmin` and `vendor` roles alongside customer; login UX requirements for password visibility.
- `show-booking`: Checkout may be entered while unauthenticated; authentication is required at pay/hold continuation, not as a blocking first screen.
- `web-ui-figma`: Profile section, login eye/spacing, deferred-auth checkout, and operator UIs for venue/vendor/city flows consistent with existing brand patterns.

## Impact

- API: `UserRole` and guards (`apps/api/src/users`, `apps/api/src/auth`); admin controller/service split for venues/cities/vendors vs vendor show APIs; new profile endpoints (mobile/password); list venues for dropdowns; booking ownership for vendor-scoped shows if needed.
- Web: `admin-catalog.tsx`, `auth-form.tsx`, `checkout-form.tsx`, `account-control.tsx`, new profile routes/components, vendor vs superadmin admin shells.
- Mobile (follow-up if in scope for apply): profile password/mobile if web is primary; tickets already partially present.
- Data: migration for new roles; optional `vendorId` / ownership on Show; venue list endpoints.
- Assumptions: credential sharing is “create account + display/copy email and temporary password once” (no separate invite-email product in this change); vendors pick cities from superadmin-managed city list; one vendor owns the shows they create.
