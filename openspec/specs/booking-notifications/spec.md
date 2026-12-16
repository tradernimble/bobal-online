# booking-notifications Specification

## Purpose

Delivers booking confirmation to customers by email and WhatsApp after a ticket is confirmed, triggered through Bobal's own notifications API (SMTP + Meta WhatsApp Cloud API).

## Requirements

### Requirement: Notifications API triggers booking confirmation
The system SHALL expose an API that triggers booking confirmation notifications for a confirmed booking without relying on a third-party notification SaaS (ESP/BSP) to orchestrate delivery.

#### Scenario: Trigger after confirmation
- **WHEN** a booking becomes confirmed and the notifications API is invoked for that booking
- **THEN** the system attempts email and WhatsApp confirmation for the booking contact channels

#### Scenario: Unknown or unconfirmed booking
- **WHEN** the notifications API is invoked for a booking that does not exist or is not confirmed
- **THEN** the system rejects the request and does not send notifications

### Requirement: Send email confirmation on ticket confirm
The system SHALL send an email confirmation to the booking contact email when booking confirmation notifications are triggered.

#### Scenario: Email after confirmation
- **WHEN** booking confirmation notifications are triggered for a booking with a usable email
- **THEN** the system sends an email that includes show name, venue, date/time, ticket reference, quantity, amount paid, and a scannable QR code whose payload is the customer ticket text (heading "Bobal ticket", ticket reference, show, ticket type and quantity, venue, and showtime)

#### Scenario: Email ticket QR
- **WHEN** a booking confirmation email is sent
- **THEN** the message includes an inline QR image whose encoded text is the same multi-line customer ticket text used on the customer ticket (heading "Bobal ticket", ticket reference, show, ticket type and quantity, venue, and showtime)

#### Scenario: Missing email
- **WHEN** booking confirmation notifications are triggered without a usable email address
- **THEN** the system records a notification failure for email and continues other channels

### Requirement: Confirmation email From address
The system SHALL send customer booking confirmation emails from `notification@bobal.online`.

#### Scenario: From address on confirmation email
- **WHEN** a booking confirmation email is sent
- **THEN** the message From address is `notification@bobal.online`

### Requirement: Send WhatsApp confirmation via Meta Cloud API
The system SHALL send a WhatsApp confirmation to the booking mobile number using the Meta WhatsApp Cloud API template send contract (same approach as whatsapp-business-jaspers-market Graph API message sends), not a BSP such as Twilio or Gupshup.

#### Scenario: WhatsApp after confirmation
- **WHEN** booking confirmation notifications are triggered with a valid mobile number
- **THEN** the system sends a WhatsApp Cloud API template message that includes show name, venue, date/time, and ticket reference

#### Scenario: WhatsApp delivery failure
- **WHEN** the Meta Cloud API rejects or fails to accept the confirmation send
- **THEN** the system records the failure without rolling back the confirmed booking

### Requirement: Notification delivery is idempotent
The system SHALL not send duplicate confirmation messages for the same booking and channel after a successful send.

#### Scenario: Repeated confirmation event
- **WHEN** booking confirmation notifications are triggered more than once for the same booking
- **THEN** email and WhatsApp confirmations are sent at most once per channel for that booking
