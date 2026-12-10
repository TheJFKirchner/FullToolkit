# Save a slide or a visual to the library

For the main conversation. No builder.

- Only when the person says they like a slide or a chart, or asks to save it.
- Launch `design-librarian` with:
  ```
  library folder: design-library
  visuals: slide paid-by-lob from deck folder decks/may-claims (the whole slide)
  ```
  Only the chart: "the visual of slide paid-by-lob (slides/results.visual.js#paid-by-lob) from deck folder decks/may-claims".
- It saves a small copy on made-up sample rows, never the deck's data or words, and replies with the new id and its picture. The deck is never changed.
- It stops if a project word cannot be taken out.
