# Spec Delta

## ADDED Requirements

### Requirement: Checkout entry does not require login first
The system SHALL allow a customer to open the checkout/payment screen and review attendee and ticket fields without being signed in. The system SHALL NOT redirect or block that first entry solely for lacking a session.

#### Scenario: Guest opens checkout
- **WHEN** an unauthenticated customer opens the checkout screen for a bookable show
- **THEN** the checkout UI is shown without requiring login first

### Requirement: Authenticate before pay when session missing
When a customer proceeds to create a booking hold or start payment and is not authenticated, the system SHALL require sign-in (or registration) while preserving checkout context, then continue the hold/payment flow after a successful session is established.

#### Scenario: Guest proceeds to pay then signs in
- **WHEN** an unauthenticated customer continues to hold tickets or pay and then successfully signs in with checkout context preserved
- **THEN** the system continues the booking hold and payment flow for that checkout

#### Scenario: Guest abandons sign-in before pay
- **WHEN** an unauthenticated customer is prompted to sign in to continue payment and does not complete authentication
- **THEN** the system does not create a paid booking and does not open Razorpay checkout
