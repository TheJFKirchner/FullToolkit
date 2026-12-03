# Make a deck

`<skill>` = `.claude/skills/presentation`. Run from the project folder.

## Before

- Agree the storyline, then the visuals: a library id per slide and the `data/` table each reads.
- A table that does not exist yet: the project's script writes it first (`add-a-slide.md`, "Data first").
- Library: found at run time: `--library <folder>`, else `design-library` beside `.claude` above the deck, else beside this skill; none: pass `--library`. Its lists: `support/index/slides.md`, `charts.md`, `tables.md`, `hero-cards.md`, `animations.md`, `motion.md`, `themes.md`.

## Make it

```
node <skill>/scripts/deck.js new may-claims --title "May claims review" --theme TH-01
```

| Part | Is |
| --- | --- |
| `may-claims` | the deck name: `decks/may-claims/` beside the project's `CLAUDE.md`; a path puts it exactly there |
| `--title` | shown in the bottom bar; 30 characters at most; default: the name. Kept in `page-map.json` |
| `--theme` | a theme id, used once to copy `theme.css` in; default TH-01 |

- Writes `page-map.json` (title, theme, no slides yet), `slides/` (empty), `theme.css`, `styles.css`, the host copies, `fonts.css` and an empty `presentation.html`.
- The decks folder can be set in the project map: a row whose Holds cell starts "Decks", or a line `Decks: <folder>`.
- It stops if the folder already holds a deck.

Next: `add-a-slide.md`.
