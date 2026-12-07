# show-booking Specification

## Purpose

Creates and confirms show bookings using ticket type and quantity, enforces inventory, and issues tickets customers can present at the venue.

## Requirements

### Requirement: Start checkout with attendee and ticket selection
The system SHALL allow a customer to start a booking by providing attendee name, mobile number, ticket quantity, and ticket type for a showtime.

#### Scenario: Valid checkout draft
- **WHEN** a customer submits valid attendee details, a positive quantity, and an available ticket type for a published showtime
- **THEN** the system creates a pending booking with a fee breakdown including ticket total, platform fee, and GST on fee

#### Scenario: Insufficient inventory
- **WHEN** a customer requests more tickets than remain available for that ticket type and showtime
- **THEN** the system rejects the booking and leaves inventory unchanged

### Requirement: Hold inventory until payment resolves
The system SHALL reserve requested tickets while a booking is pending payment and release them if payment fails or the hold expires.

#### Scenario: Successful hold
- **WHEN** a pending booking is created for available tickets
- **THEN** those tickets are unavailable to other customers until the hold ends or payment confirms

#### Scenario: Hold expiry
- **WHEN** a pending booking's payment hold expires without confirmation
- **THEN** the system cancels the pending booking and restores inventory

### Requirement: Confirm ticket after successful payment
The system SHALL mark a booking confirmed only after payment success and issue a ticket reference usable at the venue.

#### Scenario: Payment success confirms ticket
- **WHEN** payment for a pending booking succeeds
- **THEN** the booking becomes confirmed and a ticket reference is available to the customer

#### Scenario: Payment failure
- **WHEN** payment for a pending booking fails
- **THEN** the booking is not confirmed and reserved inventory is released

### Requirement: Customer can view confirmed tickets
The system SHALL let an authenticated customer retrieve their confirmed bookings and ticket references.

#### Scenario: List confirmed tickets
- **WHEN** an authenticated customer requests their tickets
- **THEN** the system returns their confirmed bookings with ticket references and show details
