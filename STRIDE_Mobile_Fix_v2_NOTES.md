# STRIDE Mobile Fix v2

Changes:
- Fixed Surf boundary behavior so reaching the final transition does not dismiss the schedule-path popup; BACK remains available.
- Added propagation guards to the Surf panel/buttons so map dismissal cannot be triggered by panel clicks.
- Mobile: removed the decorative coordinate/locator square from the dashboard header using an explicit mobile hide rule.
- Mobile: changed search layout so Destination and Find Location controls share the same row, with the Find icon compact on the right.
- Mobile: FEST MODE becomes an icon-only compact control while desktop remains unchanged.
- Mobile: route legend (Current floor / Other floors) moves to the left side of the map viewport.
- Existing desktop layout is preserved outside the mobile breakpoint.
