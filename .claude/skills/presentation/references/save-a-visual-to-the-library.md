# Save a visual to the library

- When the person says they like a slide or a chart, or asks to save it. Never by hand.
- The `design-librarian` agent copies it into the library as a new item: the visual's script (`slides/<name>.visual.js`) with `file = "sample"`, role-named columns and made-up sample rows, its data note, a one-sentence purpose. The deck is never changed.

## Steps

1. `node .claude/skills/presentation/scripts/deck.js list <deck>`: note the deck folder and the slide's id.
2. The library: `--library <folder>`, else `design-library` beside `.claude` above the project, else beside this skill.
3. Launch `design-librarian` with:
   ```
   library folder: design-library
   visuals: slide paid-by-lob from deck folder decks/may-claims (the whole slide)
   ```
   Only the chart: "the visual of slide paid-by-lob (slides/paid-by-lob.visual.js) from deck folder decks/may-claims".
4. It replies with the new id and its picture. `deck.js show <new id>` prints its parts.

- It stops if a project word cannot be taken out. It never edits the deck or another item.
