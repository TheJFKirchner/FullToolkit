# Older decks

## Earlier layout

Files loose in the deck folder (`page-map.json`, `theme.css`, `host-tools/` at its root). Every command stops and names:

```
node .claude/skills/presentation/scripts/deck.js convert <deck>
```

- Moves the map, commentary and checked-text files into `slides/`; the look files and `motion/` into `support/`; the shared files into `support/engine/`.
- Points the map's theme, font and card frame lines at `support/`.
- Never overwrites: a place already taken stops it and names the file.
- Run again: "Nothing to convert".

## Old form

`build` stops on a slide holding any of these and names the command:

- No `page-map.json`: the deck is in old form (its slide order is the numbers in the file names).
- Data copied into the slide: `data-source`, `data-cols`, chart JSON with `"col"`.
- A static chart (`data-echart`) or a typed table (`<table data-spot="table">`): a library slide from before visual boxes.

```
node .claude/skills/presentation/scripts/deck.js convert <deck>
```

- Copied data: each chart, table, hero card or animated chart is added again from the library by its `data-item` id, with the columns and format the slide recorded: `slides/<file name>.visual.js` (the slide's own file name, number included), the spot now `<div data-item=... data-visual-file="<file name>.visual.js">`.
- The source becomes a path from the project folder (`../../data/x.csv` becomes `data/x.csv`; a report, `reports/<report>::<section>::<table>`).
- A static chart or typed table: the library slide's current box for that spot, `const file = null;` with a `MANUAL:` line. Name its data and columns there, or copy another library item over the file (`change-a-slide.md`).
- The old block is kept as `<file name>.visual.old.txt`; build lists it until deleted. Redo hand edits (names, colours, highlights) in the new script.
- Old `data-shape` or `data-calc` that changed the rows: a `MANUAL:` line in the header; do that in the Python script that writes the data.
- No library id, no library box for the spot, or the library cannot fill it: a stub script with a `MANUAL:` line.
- Data for the words becomes `<div data-words data-file data-columns hidden></div>` (one from the first rewrite, with `data-cols`, gets `data-columns`).
- Placeholders in the words give the same figures as before.
- Writes `slides/page-map.json` from the file names, in their order. The names are kept, numbers included; nothing is renamed.
- Then `check` and the contact sheet.
- Text boxes (LY-10 to LY-15) with `{section.metric}` placeholders: none to convert; no earlier deck command could put a text box in a slide.

## No slides/ folder

Decks made before slides were separate files: `presentation.html` and `styles.css` only.

- Opening, sending, `check` and `screenshot.js` work.
- `convert` and `build` stop.
- Edit a slide in `presentation.html` between `<!-- SLIDES:START -->` and `<!-- SLIDES:END -->`, never below. To work on it slide by slide: a new deck, and the slides added again.
