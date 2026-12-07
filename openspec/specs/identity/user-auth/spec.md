# identity/user-auth Specification

## Purpose

Authenticates customers and issues sessions so web and mobile clients can book shows and access booking history securely.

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
- **THEN** the system returns an authenticated session for that customer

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
