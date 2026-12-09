# Save a visual to the library

For the main conversation. No builder.

- Only when the person likes a visual or says to save it.
- Launch `design-librarian` with:
  ```
  library folder: design-library
  visuals: section s4_paid_by_type of dashboard folder dashboard (sections/s4_paid_by_type/visual.js)
  ```
  An npm-form dashboard: `Src/Sections/<id>.visual.js`.
- The library folder: `design-library` beside a `.claude` folder above the dashboard; else ask for it.
- It saves a small copy on made-up sample rows, never the dashboard's numbers, columns or names, and replies with the new id and its picture. The dashboard is never changed.
