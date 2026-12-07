# payments-razorpay Specification

## Purpose

Collects payment for pending bookings through Razorpay and updates booking payment state based on verified payment results.

## Requirements

### Requirement: Create payment order for pending booking
The system SHALL create a Razorpay order for a pending booking amount and return client payment credentials needed to complete checkout.

#### Scenario: Order created for pending booking
- **WHEN** a customer proceeds to pay for a valid pending booking
- **THEN** the system creates a Razorpay order for the booking total and returns the data needed to open Razorpay checkout

#### Scenario: Cannot pay non-pending booking
- **WHEN** a customer requests payment for a booking that is not pending payment
- **THEN** the system rejects the request

### Requirement: Verify payment before confirmation
The system SHALL verify Razorpay payment authenticity before marking a booking paid.

#### Scenario: Valid payment signature
- **WHEN** the client reports a completed Razorpay payment with a valid signature for the booking's order
- **THEN** the system marks the booking paid and triggers ticket confirmation

#### Scenario: Invalid payment signature
- **WHEN** the client reports a payment with an invalid signature
- **THEN** the system rejects the confirmation and does not mark the booking paid

### Requirement: Handle payment webhooks
The system SHALL process Razorpay webhooks to reconcile payment status for bookings.

#### Scenario: Captured payment webhook
- **WHEN** Razorpay sends a verified webhook that a payment for a known order was captured
- **THEN** the system marks the related booking paid if it is not already paid

#### Scenario: Failed payment webhook
- **WHEN** Razorpay sends a verified webhook that payment failed for a known order
- **THEN** the system marks the booking payment failed and releases held inventory

### Requirement: Do not store raw card numbers
The system SHALL NOT store full card numbers; card and UPI collection MUST occur through Razorpay checkout.

#### Scenario: Checkout uses Razorpay
- **WHEN** a customer pays for a booking
- **THEN** sensitive payment credentials are entered only in Razorpay-controlled UI, not persisted by Bobal
