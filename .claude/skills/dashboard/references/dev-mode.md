# Dev mode: labels, marked text and source cards

What this does
1. A second view of the page for the person building it: every section, filter and generated commentary unit carries
   a label, so a change can be asked for by name ("change the S5 chart"), and the words a person or an agent wrote are marked.
2. It is the dev page only (`npm run dev`, address ending `?dev=1`). The served page (`npm run serve`), an offline
   report file and the page without `?dev=1` hold no label, mark, style or script of it: every hook sits behind
   `import.meta.env.DEV`, so a build is the same, byte for byte, as one made before dev mode. The only text edited in
   the page is generated commentary (below); change other words with `npm run reword` or by asking.
Run every command in the dashboard folder.

Start it
  npm run dev          -> prints two addresses: `Local: http://localhost:5173/` and `Dev view ...: http://localhost:5173/?dev=1`
  npm run shot -- overview --dev     a picture of a tab in the dev view; prints `dev:` with the corner's counts
  The corner (bottom right) has "Dev marks: on / off" (hides and shows everything without leaving dev mode) and
  three counts for the open tab: written sentences, typed figures, generated commentary bullets, each with its
  checked part: `7 written sentences (2 checked)`. Clicking a count jumps to the next one not checked.
  The counts cover the open tab only (they change when the tab does). With the switch off no dev tooltip shows,
  and editing is off too: a click on a commentary bullet opens nothing, and an open editor closes without saving (its
  words come back when the switch is on again). The choice is remembered across reloads, per browser (localStorage `dv-off`,
  as in the report tool). A unit being edited still counts its bullets as last saved.
  A built or served page never shows dev mode, even with `?dev=1`: only `npm run dev` does.
  `npm run stop` stops the dev page only (not a served dashboard).

Labels (small dark pill, just inside the top-right corner of its piece; hidden until the mouse is over the piece or the
label, and while its card is pinned; only its opacity changes, so nothing shifts)
  | Label | Piece | Comes from |
  | --- | --- | --- |
  | `S5 · paid-by-lob` | a section | its file `s5_paid_by_lob.jsx` (nothing is renumbered) |
  | `F1 · region` | a filter | its place in the page's list of filters (first use by the sections) and its name |
  | `C1` | a generated commentary unit | its id in `commentary.json` |
  - Parts show on hover: `S5.title`, `S5.note`, `S5.chart` (or `.table`, `.tiles`), `S5.text` (a summary or text item), `S5.basis`.
  - Clicking a label copies one line for the agent and pins the card: `S5 · paid-by-lob, dashboard <title or folder name>,
    file <path>`. The path is as the project sees it (the dev server walks up to the project's `CLAUDE.md`, as for the
    results log; none found: relative to the dashboard folder's parent). A section's file is `Src/Sections/<id>.jsx`,
    a filter's `dashboard.config.json`, a commentary unit's `commentary.json` (its label is its C id).
  - The pinned card lists the piece's parts as small buttons (title, note, chart ...); one copies the same line for
    that part: `S5.chart · paid-by-lob, dashboard <name>, file <path>`.
  - A commentary unit sits inside its section: hovering it shows the section's label and the `C` label together.
    A commentary card has no part buttons (parts belong to sections).
  - Hovering a label shows the source card beside the mouse; it follows the mouse. Clicking pins it (the text can be
    selected; a click elsewhere closes it) and still copies the label.

The source card (dashboard section; a line with nothing to show is left out)
  | Line | Comes from |
  | --- | --- |
  | File | the section file |
  | Library item | `meta.use` |
  | Data | `meta.tables`, the input file behind each (the manifest's source) and when the data was loaded |
  | Period | the dashboard's period line and the filters that reach this section (a set filter the section ignores is named as "set but does not apply here") |
  | Source line | the basis under the chart, as shown |
  | Figures | each metric the title and note use, with its value now (a title or note made by code: every metric of the section) |
  | Findings | `finding N: <sentence>` for each row of the project's results log whose Source cell names this dashboard and the section |
  | This dashboard's findings | rows whose Source cell names this dashboard but none of its sections: on every section's card |
  | Built | when the data was last loaded |
  - Findings: the dev server reads `results.md` beside the project's `CLAUDE.md` (else the latest `versions/<period>/results.md`;
    found by walking up from the dashboard folder) each time a card opens. Matched through the Source cell only, never
    by wording: the dashboard by its folder as the project sees it (`dashboard`, `dashboards/claims`; `dashboards` or
    `other/dashboard` do not count), a section by its id or file as a whole word (`s2_paid_by_month`, `s2_paid_by_month.jsx`).
    A pipe in a cell is written `\|`. No log, or no row: no line.
  - A filter's card shows its name, column, label and type; a commentary unit's its file, filters and source.
  - A card may show file paths and finding numbers: the dev page is never handed out.

Marks on text (title, note, summary and text sections; not the basis, axes, legends or table headings)
  | Mark | Means |
  | --- | --- |
  | dotted underline | a calculated figure: a `{metric\|format}` placeholder filled from the data; hover names the metric and format |
  | light green | a formula sentence: it holds at least one calculated figure; text made wholly by code is formula text too |
  | light red | a written sentence: no calculated figure in it |
  | stronger red, red underline | a typed figure: a number typed into the words, with its sign or unit ($8.5M, -6.0%, 30 days, 12 percent); not a bare year (1900 to 2099), nor digits inside a name (Q3, COVID-19) |
  | light red per bullet, with the unit's `C` id | generated commentary from `commentary.json`, whatever it holds |
  | light orange (typed figure: stronger orange, orange underline) | the same text once marked checked |
  - Per sentence: "Paid rose 12%. This follows the new contract." leaves the first plain and marks the second.
  - A headline or note that is a function in code counts as calculated: green, no red; hover says "made by code". A summary
    or text section's words are marked per sentence: figures it fills through `Src/Lib/words.js` (`w.number`, `w.pct`,
    `w.rose` ...), its `{metric|format}` parts and its `figure` spots count as calculated; a number put in with a plain
    `${...}` shows as typed. A bold lead-in (`<b>Volume.</b> The data holds ...`) is part of the sentence after it.
  - How code-made words are told apart: on the dev page only, `words.js` helpers wrap what they print in invisible
    marker characters, and only while the section's headline, note or text item is being worked out; charts, tables,
    cards and tooltips get plain text. The markers are taken out before anything is drawn. A helper copied into a
    variable when the section file loads (`const f = w.pct` at the top) is not tracked: its figures show as typed.
  - Marks follow the filters: they are worked out from the figures the page shows now.

Checking text (dev server only)
  - Hover a written sentence, a sentence holding a typed figure or a commentary bullet: a small tick sits at its end.
    Click: red turns orange; click again: red. A formula sentence with no typed figure cannot be checked.
  - Kept in `dev-checked.json` in the dashboard folder (the only file dev mode writes there besides `commentary.json`),
    through `/__dev/checked` and `/__dev/save-checked` (Tools/devedit.mjs; `apply: 'serve'`; another machine, origin or
    host is refused; only that file is written). Keyed by the piece's file: a section `Src/Sections/s1_paid_by_type.jsx`,
    a commentary unit `commentary.json#C1` (so a renumbered label keeps its checks; a file renamed starts unchecked and
    gets its checks back under its old name). A file written with label keys (`S1`, `C1`) is still read; on the first
    write each old entry moves to its new key when the label still resolves to a file, else it is left as it is.
    Per piece a fingerprint of each checked sentence's
    words, calculated figures counted as their metric, so a filter or data change keeps the check. A bullet's fingerprint
    also holds its scenario's filters. A sentence whose words change is red again. Each click sends one check or uncheck,
    applied to the file as it is then (two open pages do not undo each other). An entry is dropped only when it is
    unchecked or its commentary bullet is no longer in `commentary.json` (a missing section file keeps its entries); a section's old
    fingerprints (words since changed) stay in the file, harmless. A file damaged by hand or by a merge is never
    overwritten: a click says so (fix or delete it) and changes nothing.
  - The built and offline pages never read the file.

Editing generated commentary (dev page only; nothing else on a dashboard is editable)
  - Click a bullet of a unit to edit it in place (plain text). Enter adds a bullet (splits at the caret); it never saves.
    An emptied bullet is removed (Backspace on an empty one). Only the Save button or Ctrl+Enter saves; Esc cancels.
  - A hand change to `commentary.json` while an editor is open does not reload the page: the editor shows "commentary.json
    changed on disk since this page read it, so nothing can be saved. The words you typed are still in the box: copy them,
    then reload the page", and Save is refused from then on. With no editor open the page reloads at once.
  - Save (`/__dev/commentary`) rewrites only the `commentary` list of the item now shown (its id and `filters`); every
    other item, field, the indentation, key order and trailing newline stay byte for byte. It is refused when
    `commentary.json` changed on disk since the page read it: the message says to reload and that the typed words are
    still in the box. After a save the page reloads itself with the new text (not while another unit is open for
    editing: the message then says to reload). An edited bullet that was checked is red again.
  - An open edit belongs to its scenario: choosing another filter value shows that scenario's bullets (the edit is
    never saved into it); choosing the first value again shows the edit again.

Find a file from a label
  npm run status      prints each section as `S5 · paid-by-lob  s5_paid_by_lob.jsx ...` and filters as `F1 · region`
  "Change the S5 chart": run status, open the file beside S5, edit it (`change-a-section.md`). A part (S5.title, S5.note) is that file's headline, note, basis.

Change the words
  npm run reword -- s5_paid_by_lob --note "..."     or ask. The page edits only generated commentary (above).

Dev mode never
  - writes into the dashboard folder except `dev-checked.json` and the commentary list of `commentary.json`; never a log or a file the reader gets
  - appears in `npm run serve`, `npm run build`, `npm run export` or the page without `?dev=1`
  - edits text other than generated commentary; a red sentence is a prompt to read it, not an error

A dashboard made before dev mode
  Copy these from this skill's `starter/` into it (a dashboard with library frames and `Src/Lib/words.js`; an older
  one first needs `older-dashboards.md`):
    Src/Dev/ (the whole folder), Src/Lib/devkit.js, labels.js, words.js
    Src/main.jsx, Src/App.jsx, Src/Components/SectionFrame.jsx, Item.jsx
    Src/Controls/FilterControl.jsx, vite.config.js
    Tools/devcard.mjs, devedit.mjs, dev.mjs, shot.mjs, cdp.mjs, status.mjs
  Hand edits to those files are replaced: tell the user first. Then `npm run check` and `npm run dev`.
