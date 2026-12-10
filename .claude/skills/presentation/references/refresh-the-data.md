# Refresh the data

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

Nothing in a slide holds data: each build reads every slide's table again.

## Steps

1. What writes the deck's tables (the First line of the deck's `rerun-steps.md`): rerun the project scripts for `data/` files. A report's table is worked out afresh at each build. A dashboard's table is read from its loaded data: when that data changed, its data load first.
2. Build:
   ```
   node deck.js build
   ```
   Every visual and every placeholder shows the new figures.
3. Read the words around each placeholder: they may need a new sentence. Fix typed figures build warns on with the placeholder it prints.
4. `check`, then the contact sheet.

## Other data

- Another table: the slide's `draws` line in the map. Another column: its const in the visual's block. Data for the words: its `data-file`.
- A new saved copy or other choices of a dashboard's table: the map's `filters`.
- A new column must be in the table: its own file first (the report's or dashboard's, or the project's script), then build.
- A column the new data lacks: build lists it with the data's columns.
- A new group (a new region) is a new row: it shows on the next build.

## Rerun projects

- `Rerun: yes`: the new period is a new version. The delivered deck is copied to `versions/<period>/<name>-<period>.html`. A rerun of the same version overwrites those copies; an earlier version's files are never touched.
- `Rerun: in place`: nothing is copied.
- A deck with commentary and versions: set `"version"` in `slides/page-map.json` to the new version before the build (`deck-basics.md`, "The map"). The build stops when that version has no commentary words file yet: say so in your reply; the main conversation starts it.
