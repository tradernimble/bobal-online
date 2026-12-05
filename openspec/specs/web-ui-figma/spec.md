# web-ui-figma Specification

## Purpose

Defines customer-facing web UI behavior so Home, Theater details, and Checkout match named Figma frames with stable spacing, alignment, and hierarchy across desktop and mobile widths.

## Requirements

### Requirement: Figma is the source of truth for customer web UI
The system SHALL implement customer web pages so that structure, section order, primary copy, and brand tokens match the corresponding Figma frames in file `6Pm3ybwH6fDEZuKgD7dPWW`, rather than a redesigned approximation.

#### Scenario: Home matches Figma Home
- **WHEN** a customer opens the Home page
- **THEN** the page reflects Figma node `296:444` (header with search/city/sign-in, category nav, hero, upcoming/featured content, category cards, footer) with matching hierarchy and wording

#### Scenario: Theater details matches Figma
- **WHEN** a customer opens a theater/show detail page
- **THEN** the page reflects Figma node `296:814` (detail media, venue/show metadata, showtime, price, Book CTA, related content) with matching hierarchy and wording

#### Scenario: Checkout matches Figma except payment entry
- **WHEN** a customer opens Checkout
- **THEN** the page reflects Figma node `296:1198` for attendee fields, ticket quantity/type, and fee summary (Tickets, Bobal fee, GST, To Pay), while payment credential entry uses Razorpay Checkout instead of custom card/UPI inputs

### Requirement: Layout alignment stays faithful at desktop width
On a desktop viewport at least 1280px wide, the system SHALL keep header controls on one row without clipping Sign in, constrain primary content to a centered max width consistent with the Figma artboard content area, and keep section grids (upcoming, categories, elsewhere, footer) evenly spaced without stretched icons or overflowing cards.

#### Scenario: Header fits without clipping
- **WHEN** a customer views Home at ≥1280px width
- **THEN** logo, search, city picker, and Sign in are visible on one header row without horizontal clipping

#### Scenario: Upcoming cards share a stable row height
- **WHEN** a customer views the Upcoming Events section at ≥1280px width
- **THEN** side cards and the featured card share a consistent row height and decorative icons remain small control-sized glyphs (not stretched to card height)

### Requirement: Layout remains usable on narrow viewports
On viewports under 768px wide, the system SHALL stack multi-column customer layouts into a single column while preserving section order and primary CTAs from the Figma frames.

#### Scenario: Home stacks on mobile
- **WHEN** a customer opens Home on a viewport under 768px wide
- **THEN** hero, upcoming, category, and elsewhere sections stack vertically with readable type and reachable Book CTAs

### Requirement: Implementers must use Figma design context
Implementers SHALL obtain design context or screenshots for the target Figma node before building or rewriting that customer screen, and SHALL NOT invent alternate hero copy or section layout when the Figma frame already specifies them.

#### Scenario: UI work without Figma context is incomplete
- **WHEN** a customer screen is claimed done
- **THEN** it was built against the named Figma node’s design context or screenshot and visually aligns with that frame aside from the Razorpay payment exception
