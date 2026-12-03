# Theme, frame, masthead, widths

Run in the dashboard folder.

Order, tabs, filter places, title, masthead words: `page-map.json` (the skill's "The page map"). Here: swapping or restyling a piece.

## Theme: `Src/theme.css`

- Line 1 names it (`/* TH-01 light, copied from the design library. Edit freely. */`), then the `:root { ... }` block, the same file a report and a deck copy.
- Edit a token there; every visual follows (`"var(--blue)"` in scripts).
- Another theme: `npm run theme` lists them; `npm run theme -- TH-02` replaces the file (the one before: `Src/theme.css.old.txt`).
- No library found: once with `--library <design-library folder>`; it is remembered.

## Frame: `Src/Shell/frame.html`

- The shell's own markup, with the places the page fills written `{{masthead}}`, `{{controls}}`, `{{sections}}`, `{{footer}}`. Its styles and script: `frame.css`, `frame.js` beside it.
- The page puts the masthead in `{{masthead}}`, the dashboard filters in `{{controls}}`, one `<section>` per tab of the map in `{{sections}}` and the source line in `{{footer}}`; the frame's script builds the tabs or menu from the map's `tabs`.
- The tab bar shows even with one tab, as the shell item draws it.
- Another shell: `npm run shell -- SH-01` (SH-03 tabs, SH-01 one column, SH-02 side menu). The masthead and the map are untouched.
- The source line at the bottom: `"dataSource"` in `dashboard.config.json`.

## Masthead: `Src/Shell/masthead.html`

- Its words are in the map (`title`, `description`, `prepared_by`, `date`, `logo`) and fill `{{title}}` and the rest; an empty one closes up. Its styles: `masthead.css` beside it.
- `{{period}}` is a box: `Src/Shell/masthead.visual.js`, `file = "meta"`, `value = "as_of_month"` ("Sep 2026"). Edit its words and column there.
- The `"meta"` row: `as_of` (the data's latest date), `updated` (the day it was pulled), ISO; as words: `as_of_month` ("Sep 2026"), `as_of_date`, `updated_date` ("Sep 30, 2026"). Read the word columns with `format = "text"`; never `"month"` here (it shows "Sep 26").
- Another place following the data (the date): in `masthead.html` put `<span data-visual-file="<name>.visual.js"></span>` where `{{date}}` is, and write `Src/Shell/<name>.visual.js` (`file = "meta"`, e.g. `value = "updated_date"`).
- Another masthead: `npm run masthead -- MH-02 [--col value=as_of_date]`. The words stay (they are in the map), and so does `masthead.visual.js`; `--col` only to change the period box's column.

## Fonts: `Src/fonts.css`

- Whole dashboard, loaded after the theme: `npm run fonts -- <FS id>` (the map's `fonts` line).

## Card frame: `Src/card-frame.css`

- Outside of hero cards: `npm run card-frame -- <CF id> [--in <section>]` (`--in`: that section only, `Src/card-frame-<name>.css`, the map's `card_frames`).

## The copies

- `theme`, `shell` and `masthead` each replace this dashboard's copy and keep the one before as `<file>.old.txt` (nothing reads it; redo hand edits, then delete it).
- Edit a copy freely; keep its `{{...}}` places.

## Widths, spacing

- Spacing and sizes, `Src/custom.css`: `--page-width`, `--section-gap`, `--section-pad`, `--chart-height` (all charts). One chart: `height={300}` on its `<Item>`.
- Width: `size: 'half'` in the section's `meta`; two neighbouring halves in the map's order share a row.

## Check

`npm run check`, then `npm run shot -- <tab>` once.
