# Save a visual to the library

Only when the user likes a visual or asks to save it. Never by hand.

- Find the section: `npm run status` (its id; its visual is `Src/Sections/<id>.visual.js`).
- Library: `design-library` beside a `.claude` folder above the dashboard, else ask for the folder.
- Launch `design-librarian` with:
  - Library: `<library folder>`
  - Visuals: dashboard section `<id>` in `<dashboard folder>` (`Src/Sections/<id>.visual.js`)
  - What it is for: one plain sentence; no company or product names
- It saves the script with `file = "sample"`, role-named columns and made-up rows; never the dashboard's numbers, columns or names. It changes nothing in the dashboard.
- A library item only re-coloured (`meta.use` names it): say so; save only if really new.
- It reports the new id and a picture. Then any dashboard adds it with `add-a-section.md`.
