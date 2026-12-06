# STRIDE Mobile + Schedule Surf Fix v3

Changes:
- Schedule Surf popup now remains open until Escape is pressed. Clicking/tapping elsewhere no longer dismisses it.
- Removed live-clock auto-snap while the Surf popup is open, so manually browsing previous/next transitions remains stable.
- Mobile Select Block, Origin, and Destination controls now use the same full-width control sizing.
- Origin and Destination use the same red downward arrow affordance as Select Block.
- Mobile Find Location button is overlaid/aligned at the right side of the Destination control without creating an extra row or changing the control width.
- Desktop layout is left unchanged by the mobile-specific search layout rules.

Validation note:
- Source-level changes were applied successfully.
- Full Vite production build could not be run in this environment because dependency installation timed out; the extracted project therefore has no installed vite binary here.
