# Spec Delta

## Purpose

Gives authenticated customers a profile area to review tickets they booked and to update their mobile number and password without contacting support.

## ADDED Requirements

### Requirement: Customer can view booked tickets in profile
The system SHALL provide an authenticated customer profile view that lists that customer's confirmed bookings with ticket references and show details.

#### Scenario: Profile lists confirmed tickets
- **WHEN** an authenticated customer opens the profile tickets section
- **THEN** the system shows their confirmed bookings with ticket references and show details

#### Scenario: Unauthenticated profile tickets blocked
- **WHEN** an unauthenticated visitor requests profile tickets
- **THEN** the system requires authentication before showing tickets

### Requirement: Customer can change mobile number
The system SHALL allow an authenticated customer to update their mobile number to a value not already used by another account.

#### Scenario: Successful mobile change
- **WHEN** an authenticated customer submits a new valid mobile number that is not already registered
- **THEN** the system updates the account mobile and subsequent sessions reflect the new number

#### Scenario: Mobile already in use
- **WHEN** an authenticated customer submits a mobile number already registered to another account
- **THEN** the system rejects the change and leaves the existing mobile unchanged

### Requirement: Customer can change password
The system SHALL allow an authenticated customer to change their password by providing the current password and a new password that meets credential rules.

#### Scenario: Successful password change
- **WHEN** an authenticated customer submits the correct current password and a valid new password
- **THEN** the system updates the credential so the new password is required for subsequent sign-in

#### Scenario: Wrong current password
- **WHEN** an authenticated customer submits an incorrect current password
- **THEN** the system rejects the change and leaves the existing credential unchanged
