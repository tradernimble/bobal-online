# Tasks

## 1. Roles, ownership, and migrations

- [ ] 1.1 Extend `UserRole` with `superadmin` and `vendor`, migrate existing `admin` rows to `superadmin`, and verify migration applies cleanly on a local DB
- [ ] 1.2 Add show ownership column (`createdByUserId` / equivalent), backfill existing shows to the seed superadmin, and verify FK + backfill via a query or test
- [ ] 1.3 Update auth guards/decorators so catalog routes accept `superadmin` (and treat legacy `admin` if needed); verify non-operator tokens still get 403 on admin routes

## 2. Superadmin master data APIs (venues, cities, vendors)

- [ ] 2.1 Add operator `GET` venues (filterable by city/active) and keep superadmin-only venue create/update; verify list returns venues usable for dropdowns and vendor calls cannot write venues
- [ ] 2.2 Restrict city create/update to superadmin only; verify vendor city write returns 403 and active cities still list for operators/public as today
- [ ] 2.3 Add superadmin create-vendor (and optional password reset) endpoint that hashes password and returns credentials once; verify duplicate email rejected and role is `vendor`
- [ ] 2.4 Require `venueId` on show create/update, set ownership for vendor creators, enforce vendor can only mutate own shows; verify free-text venue side-create path is removed from API usage and cross-vendor update fails

## 3. Customer profile APIs

- [ ] 3.1 Add authenticated change-mobile endpoint with uniqueness checks; verify success updates mobile and conflict returns error without changing the old value
- [ ] 3.2 Add authenticated change-password endpoint requiring current password; verify wrong current password fails and correct change allows login with the new password
- [ ] 3.3 Confirm `GET /bookings/my-tickets` remains the source for profile tickets and returns only the caller’s confirmed bookings

## 4. Operator web UI (superadmin + vendor)

- [ ] 4.1 Gate `/admin` by session role (`superadmin` | `vendor`) instead of display-name heuristics; verify customers see denied and operators enter the console
- [ ] 4.2 Add superadmin Venues tab (CRUD/soft-deactivate) and Vendors tab (create + copy credentials); verify a new venue appears in the show venue dropdown
- [ ] 4.3 Replace show-form free-text venue with city + venue dropdowns (venues filtered by city); verify save sends `venueId` only and vendor UI omits city/venue/vendor master write tabs
- [ ] 4.4 Ensure cities remain superadmin-managed and vendors only select cities from the master list; verify vendor cannot create a city from the UI

## 5. Login UX, checkout auth timing, customer profile UI

- [ ] 5.1 Add password show/hide eye control on the login form without clearing input; verify toggle masks/unmasks and existing login still works
- [ ] 5.2 Increase spacing between password field area and login submit button; verify visually distinct gap on sign-in page
- [ ] 5.3 Allow guest entry to checkout form; on Hold/Pay without session, redirect/sign-in with preserved draft then resume; verify guest first paint is not a login wall and pay after login creates hold/order
- [ ] 5.4 Add web profile section (tickets list, change mobile, change password) reachable from account controls; verify tickets render from API and profile updates succeed/fail per API rules

## 6. Integration checks

- [ ] 6.1 End-to-end: superadmin creates city + venue + vendor → share credentials → vendor logs in → creates published show with venue dropdown → show appears in public catalog for that city
- [ ] 6.2 End-to-end: guest opens checkout → fills form → signs in at pay → completes Razorpay (or stubbed) path → sees ticket under profile
- [ ] 6.3 Regression: existing seed superadmin can still manage bookings list; inactive venue still hides shows from public discovery

## Workflow follow-up

- Archive the change after implementation review with `openspec archive` (or the project’s archive skill) once apply is complete.
- Sync main specs if archiving is deferred but requirements should land early.
