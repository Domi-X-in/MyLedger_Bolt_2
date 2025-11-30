# Implementation Notes

## Header Controls
- Introduced `HeaderControls` (`src/components/Layout/HeaderControls.tsx`) to centralize the top-right layout that contains the dark/light toggle and profile avatar menu.
- `DashboardHeader` and `AdminHeader` now consume this component to ensure the same UX (theme button + avatar chip with dropdown) across main screens.
- Reuse this component whenever new pages need a header with user controls so that updates to the design propagate everywhere automatically.
