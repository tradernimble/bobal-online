# catalog-discovery Specification

## Purpose

Lets customers discover venues and shows by city, category, and search, and open show detail pages ready for booking.

## Requirements

### Requirement: City-scoped catalog browsing
The system SHALL list published shows at active venues filtered by the customer's selected city.

#### Scenario: Browse theatres in selected city
- **WHEN** a customer selects a city and opens the Theatres category
- **THEN** the system returns published theatre shows at active venues available for that city

#### Scenario: Empty city results
- **WHEN** a customer selects a city with no published shows at active venues
- **THEN** the system returns an empty list without error

### Requirement: Category navigation
The system SHALL expose catalog categories including Theatres, Movies, Eco-retreats, Resorts, and Water.

#### Scenario: Open a category
- **WHEN** a customer opens a category from navigation
- **THEN** the system returns published items for that category in the selected city that belong to active venues

### Requirement: Search catalog
The system SHALL search published events, theatres, and movies by text query within the selected city.

#### Scenario: Matching search
- **WHEN** a customer searches with a query that matches published catalog items at active venues
- **THEN** the system returns the matching items

#### Scenario: No matches
- **WHEN** a customer searches with a query that matches nothing
- **THEN** the system returns an empty result set

### Requirement: Public discovery requires published show and active venue
The system SHALL include a show in public catalog list and detail only when `show.published` is true and the show's venue has `active` true. Inactive venues MUST be omitted from list results; detail for a show at an inactive venue MUST return not-found (same as unpublished or missing).

#### Scenario: Inactive venue omitted from list
- **WHEN** a customer lists catalog shows and a published show belongs to a venue with `active` false
- **THEN** the system omits that show from the list

#### Scenario: Inactive venue detail not found
- **WHEN** a customer requests show detail for a published show whose venue has `active` false
- **THEN** the system returns a not-found response

### Requirement: Public show list enrichment
`GET /catalog/shows` SHALL return each matching show with `startingPricePaise` (minimum `pricePaise` among active ticket types on active showtimes for that show, or `null` when none) and an `showtimes` array of active showtimes ordered by `startsAt` ascending. List showtimes SHALL include scheduling fields such as `startsAt` and `endsAt` and SHALL NOT nest `ticketTypes` (ticket types remain on detail).

#### Scenario: List includes starting price and active showtimes
- **WHEN** a customer requests the public show list for a city
- **THEN** each show includes `startingPricePaise` and active `showtimes` with `startsAt`/`endsAt` and without nested `ticketTypes`

#### Scenario: No active tickets yields null starting price
- **WHEN** a listed show has no active ticket types on its active showtimes
- **THEN** `startingPricePaise` is `null` and `showtimes` still lists any active showtimes

### Requirement: Show detail page
The system SHALL provide show detail including venue name, location, date, showtime window, description, starting price (`startingPricePaise`, same min-active-ticket meaning as list), and a book action when tickets are available. Detail SHALL nest active `ticketTypes` under each active showtime.

#### Scenario: View bookable show
- **WHEN** a customer opens a published show at an active venue with available ticket inventory
- **THEN** the system shows detail fields (including `startingPricePaise` and showtimes with ticket types) and a bookable call to action

#### Scenario: Unpublished, inactive-venue, or missing show
- **WHEN** a customer requests a show that is not published, belongs to an inactive venue, or does not exist
- **THEN** the system returns a not-found response
