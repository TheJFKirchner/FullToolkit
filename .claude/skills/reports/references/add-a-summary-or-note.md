# Add a summary or a note

- A text box is a script, `texts/<name>.visual.js`, like a hero card: its header names one row of figures, its function returns the sentences, figures included, as `h.html`.
- Its place is in `page-map.json`: `"text: <name>"` in `sections` (full width, at that place), or a line in `inside` (within a section). Its own styles, if any: `texts/<name>.css`.

Pick one (the library's `support/index/layout.md`)
- Summaries: LY-10 answer and three findings, LY-11 what changed, why, what to look at next, LY-12 a compact band.
- Notes: LY-13 findings list, LY-14 a callout for one caveat, LY-15 a note beside a chart.

Add it (in the report folder; needs Node.js)
```
python run.py add-text summary --use LY-10 --slot figure=total --slot figure_2=largest_label     under the masthead
python run.py add-text notes --use LY-13 --after s1_trend --slot figure=latest                   full width, closing that section
python run.py add-text caveat --use LY-14 --in s3_table --slot figure=share                      in that section's text column
python run.py add-text aside --use LY-15 --in s2_bars --slot figure=largest                      beside that section's visual
```
- Each writes the text's line in the map: none of `--after` / `--in` puts `"text: summary"` first in `sections`; `--after s1_trend` puts `"text: notes"` after that section; `--in` adds `"caveat": "s3_table"` to `inside`. Move a text later by moving its line.
- `--slot figure=<metric>`: the slots are `figure`, `figure_2`, ...; each names a column of the row it reads.
- The row: `<section>::metrics` of the section it is in or after (the first section under the masthead). Another: `--file s2_paid_by_type::metrics`, `--file s2_paid_by_type::by_claim_type`, `--file data/figures.csv`.
- It prints the header, the row it reads, and any `MANUAL:` / `info:` / `note:` line.

The script
```js
// LY-14 note-callout, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (text, figure)
const file     = "s2_paid_by_type::metrics";
const figure   = "largest_share";
const figure_2 = "largest_label";
const format   = ".0%";

export default (rows, h) => h.html`
<aside class="lib-panel nt"><p class="lib-lab">Read with care</p>
<p>${h.first(rows, figure_2)} claims make up ${h.format(h.first(rows, figure), format)} of the paid amount.</p></aside>`;
```
- Rewrite the sentences: the library's are sample wording; every run of five words or more still as in the library is a `check: ... sample wording` line until replaced.
- Or reword them in dev mode: click a bullet, headline or text spot (`dev-mode.md`, Step 5).
- Figures only through `${...}` from the header's columns; a typed figure is flagged.
- A figure from another section: `const trend_file = "s1_trend::metrics";` and `const figure_3 = "latest";`, then `h.first(files[trend_file], figure_3)` (the function takes `(rows, h, files)`).
- A claim the figures do not show stays off the page. "What to do" only when the data supports a recommendation.

Placement rules
- A summary listed first in the map's `sections` (LY-10, 11, 12) sits under the masthead in the answer box's place; one per page. `report.py` `ANSWER` is not shown beside it.
- LY-15 only `--in` a section with a visual.
- The text's root carries `id="<name>"`: a control's `shows` can name it.

Change the visual in it: `python run.py swap <name> <id>` (`change-a-section.md`).

Build and look
- `python run.py report`, then `python run.py shot`.
