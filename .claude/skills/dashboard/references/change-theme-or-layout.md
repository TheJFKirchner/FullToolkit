# Theme, frame, widths, order

Run in the dashboard folder.

## Theme: `Src/theme.css`

- Line 1 names it (`/* TH-01 light, copied from the design library. Edit freely. */`), then the `:root { ... }` block, the same one a report and a deck paste.
- Edit a token there; every visual follows (`"var(--blue)"` in scripts).
- Another theme: `npm run theme` lists them; `npm run theme -- TH-02` replaces the file.
- No library found: once with `--library <design-library folder>`; it is remembered.

## Frame: `Src/Shell/frame.html`

- One file: the shell's and the masthead's `<style>`, the shell's block with the masthead's block in its masthead spot, the shell's `<script>`.
- Masthead words: typed in their spots (`title`, `description`, `date`, `prepared-by`; a logo is an `<img>` or `<svg>` in `logo`). An empty spot closes up.
- The period spot is a box: `Src/Shell/masthead.visual.js`, `file = "meta"`, `value = "as_of_month"` ("Sep 2026"). Edit its words and column there.
- The `"meta"` row: `as_of` (the data's latest date), `updated` (the day it was pulled), ISO; as words: `as_of_month` ("Sep 2026"), `as_of_date`, `updated_date` ("Sep 30, 2026"). Read the word columns with `format = "text"`; never `"month"` here (it shows "Sep 26").
- Another spot following the data (the date): add `data-visual-file="<name>.visual.js"` to that spot in `frame.html` and write `Src/Shell/<name>.visual.js` (`file = "meta"`, e.g. `value = "updated_date"`).
- The page puts the dashboard filters under the masthead, one `<section>` per tab in the sections spot and the source line in the footer; the frame's script builds the tabs or menu.
- The tab bar shows even with one page (one tab, the dashboard's title), as the shell item draws it.
- Another shell: `npm run shell -- SH-01` (SH-03 tabs, SH-01 one column, SH-02 side menu); the masthead block is kept.
- Another masthead: `npm run masthead -- MH-02 [--col value=as_of_date]`; the typed text of every spot both share is kept.
- The previous frame is kept as `Src/Shell/frame.html.old.txt` (nothing reads it).
- The source line at the bottom: `"dataSource"` in `dashboard.config.json`.

## Widths, order

- Spacing and sizes, `Src/custom.css`: `--page-width`, `--section-gap`, `--section-pad`, `--chart-height` (all charts). One chart: `height={300}` on its `<Item>`.
- Width: `size: 'half'` in `meta`; two neighbouring halves share a row.
- Order: the `export default [...]` list in `Src/Sections/index.js`. Tabs: `export const tabs`; a section's `meta.tab`. New tab: add it there, or `--page trend --new-tab`.

## Check

`npm run check`, then `npm run shot -- <tab>` once.
