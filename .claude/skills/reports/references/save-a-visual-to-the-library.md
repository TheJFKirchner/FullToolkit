# Save a visual to the library

For the main conversation. No builder.

- Only when the person likes a visual or says to save it. One section at a time.
- Launch `design-librarian` with:
  ```
  library folder: design-library
  visuals: section s2_paid_by_type of report folder reports/claims-review (visuals/paid.visual.js#s2_paid_by_type)
  ```
- The library folder: the project map's `Design library:` line; else `design-library` beside `.claude`. None found: ask where it is.
- It saves a small copy on made-up sample rows, never the report's numbers, names or calculation, and replies with the new id and its picture. The report is never changed.
