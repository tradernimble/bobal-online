- 2026-12-12: APPROVE 6a5adce mobile home startingPricePaise (omit null; drop .00) and UTC wall-clock showtimes on picker, checkout, and bookings.

## 2026-12-12 — APPROVE photo carousel always slides

Reviewed origin/fix/photo-carousel-always-slide (8c98975, 89762fd) against the always-slide request. APPROVE. Shared EventCardPhotos drops the reduced-motion still-frame, INTERVAL_MS stays 3000, translateX 400ms is exempted only on .event-card-photos img, global reduced-motion rule remains. Diff is web CSS plus the shared component. Supersedes the 1s interval and first-photo-under-reduced-motion rules for this carousel. Not merged.
