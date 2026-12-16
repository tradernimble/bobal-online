# Spec Delta

## ADDED Requirements

### Requirement: Profile section in customer web UI
The customer web app SHALL expose a profile section reachable when signed in where the customer can view booked tickets and change mobile number and password, using existing brand tokens and stacked-form patterns consistent with sign-in screens.

#### Scenario: Signed-in customer opens profile
- **WHEN** a signed-in customer opens the profile section
- **THEN** the UI shows booked tickets and controls to change mobile and password

#### Scenario: Account entry points to profile
- **WHEN** a signed-in customer uses the account control in the header
- **THEN** they can reach the profile section (in addition to sign-out)

### Requirement: Operator UIs for master data and vendors
The web app SHALL provide superadmin UI to manage venues, cities, and vendor accounts, and vendor UI to create shows using city and venue dropdowns from master data—without free-text venue creation on the show form.

#### Scenario: Superadmin manages venues and vendors
- **WHEN** a superadmin opens the operator console
- **THEN** they can manage venue master data, cities, and create vendor accounts

#### Scenario: Vendor show form uses dropdowns
- **WHEN** a vendor opens the show create form
- **THEN** city and venue are selected from dropdowns populated from master data

### Requirement: Deferred login on checkout matches UX intent
The checkout screen SHALL remain usable for guests to fill attendee and ticket fields; login prompting SHALL occur when the customer continues toward hold/payment, then return them to continue checkout after success.

#### Scenario: Checkout does not force login wall first
- **WHEN** a guest lands on checkout
- **THEN** they see the checkout form rather than a login-only wall as the first step
