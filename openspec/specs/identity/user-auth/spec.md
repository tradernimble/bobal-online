# identity/user-auth Specification

## Purpose

Authenticates customers and issues sessions so web and mobile clients can book shows and access booking history securely. Password sign-in and Google or Facebook sign-in share that session.

## Requirements

### Requirement: Customer can register with email and mobile
The system SHALL allow a customer to create an account with a unique email, mobile number, name, and password (or equivalent credential).

#### Scenario: Successful registration
- **WHEN** a visitor submits valid name, email, mobile, and credential that are not already registered
- **THEN** the system creates the account and returns an authenticated session

#### Scenario: Duplicate email or mobile
- **WHEN** a visitor registers with an email or mobile already in use
- **THEN** the system rejects the request and does not create a second account

### Requirement: Customer can sign in
The system SHALL authenticate a registered customer and return a session usable by web and mobile clients.

#### Scenario: Valid credentials
- **WHEN** a customer submits correct sign-in credentials
- **THEN** the system returns an authenticated session for that customer: accessToken, refreshToken, and user with id, name, email, mobile, and role

#### Scenario: Invalid credentials
- **WHEN** a customer submits incorrect credentials
- **THEN** the system rejects the request without revealing whether the account exists

### Requirement: Authenticated identity on protected actions
The system SHALL identify the customer from a valid session for protected actions such as viewing their bookings.

#### Scenario: Access own bookings
- **WHEN** an authenticated customer requests their bookings
- **THEN** the system returns only that customer's bookings

#### Scenario: Missing or expired session
- **WHEN** a protected request is made without a valid session
- **THEN** the system returns an authentication error

### Requirement: Customer can sign in with Google or Facebook
The system SHALL allow a customer to sign in with Google or Facebook and receive the same session body as password sign-in. Social sign-in is customer-only. A verified provider email links an existing customer account. New social accounts are customers. The browser is redirected to Google from GET /api/v1/auth/google and to Facebook from GET /api/v1/auth/facebook. The provider returns to the matching callback route. That redirect carries a single-use handoff and MUST NOT include the access token or refresh token. The client finishes sign-in by posting `{ handoff }` to POST /api/v1/auth/social/session.

#### Scenario: Verified email links an existing customer
- **WHEN** a visitor finishes Google or Facebook sign-in with a verified email that already belongs to a customer
- **THEN** the system links that provider identity to the customer and returns accessToken, refreshToken, and user with id, name, email, mobile, and role

#### Scenario: New customer from a verified email
- **WHEN** a visitor finishes social sign-in with a verified email that is not registered
- **THEN** the system creates a customer account and returns that same session body

#### Scenario: Admin is refused
- **WHEN** the verified email or the linked identity belongs to an admin
- **THEN** the system redirects with error=social_sign_in_refused, does not create an identity, and does not issue or rotate a session

#### Scenario: Unverified Google email is rejected
- **WHEN** Google reports that the email is not verified
- **THEN** the system rejects the sign-in and does not create or link a user

#### Scenario: Facebook account without an email is rejected
- **WHEN** Facebook does not provide an email
- **THEN** the system rejects the sign-in and does not create a user

#### Scenario: Handoff exchange
- **WHEN** the client posts a valid unused handoff to POST /api/v1/auth/social/session
- **THEN** the system returns the same session body as password login, and mobile may be null

#### Scenario: Invalid, expired, or reused handoff
- **WHEN** the handoff is missing, invalid, expired, or already redeemed
- **THEN** the system responds with 401 and does not issue a session
