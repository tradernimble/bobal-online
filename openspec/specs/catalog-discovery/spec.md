# catalog-discovery Specification

## Purpose

Lets customers discover venues and shows by city, category, and search, and open show detail pages ready for booking.

## Requirements

### Requirement: City-scoped catalog browsing
The system SHALL list published shows and venues filtered by the customer's selected city.

#### Scenario: Browse theatres in selected city
- **WHEN** a customer selects a city and opens the Theatres category
- **THEN** the system returns published theatre shows available for that city

#### Scenario: Empty city results
- **WHEN** a customer selects a city with no published shows
- **THEN** the system returns an empty list without error

### Requirement: Category navigation
The system SHALL expose catalog categories including Theatres, Movies, Eco-retreats, Resorts, and Water.

#### Scenario: Open a category
- **WHEN** a customer opens a category from navigation
- **THEN** the system returns published items for that category in the selected city

### Requirement: Search catalog
The system SHALL search published events, theatres, and movies by text query within the selected city.

#### Scenario: Matching search
- **WHEN** a customer searches with a query that matches published catalog items
- **THEN** the system returns the matching items

#### Scenario: No matches
- **WHEN** a customer searches with a query that matches nothing
- **THEN** the system returns an empty result set

### Requirement: Show detail page
The system SHALL provide show detail including venue name, location, date, showtime window, description, starting price, and a book action when tickets are available.

#### Scenario: View bookable show
- **WHEN** a customer opens a published show with available ticket inventory
- **THEN** the system shows detail fields and a bookable call to action

#### Scenario: Unpublished or missing show
- **WHEN** a customer requests a show that is not published or does not exist
- **THEN** the system returns a not-found response
