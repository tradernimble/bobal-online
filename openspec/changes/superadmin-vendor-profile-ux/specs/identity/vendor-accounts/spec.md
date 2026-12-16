# Spec Delta

## Purpose

Lets the platform owner create vendor operator accounts, share credentials securely enough for handoff, and lets vendors authenticate into a session used only for managing their own shows.

## ADDED Requirements

### Requirement: Superadmin can create vendor accounts
The system SHALL allow an authenticated superadmin to create a vendor account with a unique email, name, mobile, and initial password.

#### Scenario: Successful vendor creation
- **WHEN** a superadmin submits valid vendor name, email, mobile, and initial password that are not already registered
- **THEN** the system creates a user with the vendor role and returns credentials suitable for sharing with that vendor

#### Scenario: Duplicate vendor email
- **WHEN** a superadmin attempts to create a vendor with an email already in use
- **THEN** the system rejects the request and does not create a second account

#### Scenario: Non-superadmin cannot create vendors
- **WHEN** a customer or vendor attempts to create a vendor account
- **THEN** the system rejects the request

### Requirement: Vendor can sign in with shared credentials
The system SHALL authenticate a vendor with the credentials issued by the superadmin and return an operator session usable for vendor catalog actions.

#### Scenario: Valid vendor credentials
- **WHEN** a vendor submits correct email and password
- **THEN** the system returns an authenticated session identifying the user as a vendor

#### Scenario: Invalid vendor credentials
- **WHEN** a vendor submits incorrect credentials
- **THEN** the system rejects the request without revealing whether the account exists

### Requirement: Vendor session scoped to own shows
The system SHALL allow a vendor to create and update only shows they own, and SHALL reject vendor attempts to manage other vendors' shows or superadmin-only master data (cities, venues, vendor accounts).

#### Scenario: Vendor creates own show
- **WHEN** an authenticated vendor creates a show using an existing active city context and an existing venue from master data
- **THEN** the system persists the show owned by that vendor

#### Scenario: Vendor blocked from another vendor's show
- **WHEN** a vendor attempts to update a show owned by a different vendor
- **THEN** the system rejects the request

#### Scenario: Vendor blocked from city or venue master writes
- **WHEN** a vendor attempts to create or update a city or venue master record
- **THEN** the system rejects the request
