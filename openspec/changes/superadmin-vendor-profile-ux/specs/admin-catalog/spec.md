# Spec Delta

## ADDED Requirements

### Requirement: Superadmin manages venue master data
The system SHALL allow authenticated superadmins to create, update, and soft-deactivate venue master records (name, address, city, active) independently of show creation.

#### Scenario: Superadmin creates a venue
- **WHEN** a superadmin creates a venue with name, address, and an existing city
- **THEN** the system persists the venue as master data available for show assignment

#### Scenario: Superadmin deactivates a venue
- **WHEN** a superadmin sets a venue inactive
- **THEN** the venue remains in master data for operators but its shows are omitted from public discovery per existing inactive-venue rules

#### Scenario: Non-superadmin cannot write venue master data
- **WHEN** a vendor or customer attempts to create or update a venue master record
- **THEN** the system rejects the request

### Requirement: Superadmin manages city master data for vendors
The system SHALL restrict city create and update actions to authenticated superadmins so vendors receive city options only from superadmin-managed master data.

#### Scenario: Superadmin creates a city
- **WHEN** a superadmin creates or updates a city
- **THEN** the city becomes available as a selectable option for vendor show flows and public discovery when active

#### Scenario: Vendor cannot create cities
- **WHEN** a vendor attempts to create or update a city
- **THEN** the system rejects the request

### Requirement: Show create and edit use venue dropdown
When creating or updating a show, the system SHALL require selection of an existing venue from venue master data and SHALL NOT create a new venue from free-text fields as part of the show save path.

#### Scenario: Vendor or superadmin selects existing venue
- **WHEN** an authorized operator creates a show and selects a venue from the master venue list
- **THEN** the show is persisted linked to that venue id

#### Scenario: Show save without venue selection rejected
- **WHEN** an authorized operator attempts to create a show without selecting an existing venue
- **THEN** the system rejects the request

### Requirement: Operators list venues for selection
The system SHALL provide authenticated superadmins and vendors a list of venues suitable for dropdown selection (at least active venues, including city context needed to choose correctly).

#### Scenario: Venue list for dropdown
- **WHEN** an authenticated vendor or superadmin requests venues for show assignment
- **THEN** the system returns venues that can be selected in the show form

## MODIFIED Requirements

### Requirement: Admin authentication required
The system SHALL restrict catalog management actions to authenticated operator roles as follows: superadmin for venue master, city master, vendor account administration, and any show; vendor for shows they own (including showtimes and ticket types on those shows). Legacy `admin` accounts SHALL be treated as superadmin for these checks.

#### Scenario: Admin updates catalog
- **WHEN** an authenticated superadmin (including legacy admin mapped to superadmin) creates or updates a venue or show
- **THEN** the system persists the change

#### Scenario: Non-admin blocked
- **WHEN** a customer or other non-operator user attempts a catalog management action
- **THEN** the system rejects the request

#### Scenario: Vendor updates own show catalog
- **WHEN** an authenticated vendor creates or updates a show they own
- **THEN** the system persists the change

### Requirement: Manage venues and shows
The system SHALL allow superadmins to create, update, publish, and unpublish venues and shows with city, category, media, and description. The system SHALL allow vendors to create, update, publish, and unpublish only shows they own, selecting city context and venue from master data.

#### Scenario: Publish a theatre show
- **WHEN** a superadmin or the owning vendor publishes a complete theatre show for a city
- **THEN** the show becomes visible in customer catalog discovery for that city and category when its venue is active

#### Scenario: Unpublish a show
- **WHEN** a superadmin or the owning vendor unpublishes a show
- **THEN** the show is no longer listed for new customer discovery
