# admin-catalog Specification

## Purpose

Enables operators to publish and maintain venues, shows, showtimes, ticket types, fees, and inventory that customers discover and book.

## Requirements

### Requirement: Admin authentication required
The system SHALL restrict catalog management actions to authenticated admin operators.

#### Scenario: Admin updates catalog
- **WHEN** an authenticated admin creates or updates a venue or show
- **THEN** the system persists the change

#### Scenario: Non-admin blocked
- **WHEN** a non-admin user attempts a catalog management action
- **THEN** the system rejects the request

### Requirement: Manage venues and shows
The system SHALL allow admins to create, update, publish, and unpublish venues and shows with city, category, media, and description.

#### Scenario: Publish a theatre show
- **WHEN** an admin publishes a complete theatre show for a city
- **THEN** the show becomes visible in customer catalog discovery for that city and category when its venue is active

#### Scenario: Unpublish a show
- **WHEN** an admin unpublishes a show
- **THEN** the show is no longer listed for new customer discovery

### Requirement: Soft-deactivate venue, showtime, and ticket type
The system SHALL prefer soft-deactivation over hard deletion for venues, showtimes, and ticket types. Admins SHALL deactivate or reactivate these resources by PATCHing `active` to `false` or `true`. The system SHALL NOT expose admin hard DELETE routes for venue, showtime, or ticket-type resources. Soft-deactivating a venue MUST hide its published shows from public discovery until the venue is reactivated.

#### Scenario: Deactivate a venue
- **WHEN** an admin PATCHes a venue with `{ "active": false }`
- **THEN** the venue is persisted inactive and its shows are omitted from public catalog list and detail

#### Scenario: Reactivate a venue
- **WHEN** an admin PATCHes a previously inactive venue with `{ "active": true }`
- **THEN** the venue is active again and its published shows may appear in public discovery

#### Scenario: Deactivate showtime or ticket type
- **WHEN** an admin PATCHes a showtime or ticket type with `{ "active": false }`
- **THEN** the resource is inactive for public catalog and publish completeness, and can later be reactivated with `{ "active": true }`

### Requirement: Manage showtimes and ticket types
The system SHALL allow admins to define showtimes, ticket types with prices, inventory counts, platform fee, and GST configuration used at checkout.

#### Scenario: Configure ticket types for a showtime
- **WHEN** an admin adds ticket types with prices and inventory to a showtime
- **THEN** customers can select those types during checkout while inventory remains

#### Scenario: Zero inventory ticket type
- **WHEN** a ticket type has zero remaining inventory
- **THEN** customers cannot successfully book that ticket type

### Requirement: View bookings for operations
The system SHALL allow admins to list bookings for a show or date range with payment and confirmation status.

#### Scenario: List bookings for a showtime
- **WHEN** an admin requests bookings for a showtime
- **THEN** the system returns bookings with attendee contact, ticket details, and status
