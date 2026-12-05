# Spec Delta

## Purpose

Requires customer-facing Next.js screens to match the Bobal Figma source of truth for layout, copy, hierarchy, and visual tokens, with a narrow exception for Razorpay payment entry.

## ADDED Requirements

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

### Requirement: Implementers must use Figma design context
Implementers SHALL obtain design context or screenshots for the target Figma node before building or rewriting that customer screen, and SHALL NOT invent alternate hero copy or section layout when the Figma frame already specifies them.

#### Scenario: UI work without Figma context is incomplete
- **WHEN** a customer screen is claimed done
- **THEN** it was built against the named Figma node’s design context or screenshot and visually aligns with that frame aside from the Razorpay payment exception
