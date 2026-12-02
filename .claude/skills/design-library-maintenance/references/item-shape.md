# Item shape

**The rule, any type:** you paste one thing; its top says where its data comes from; you edit it there. Data shows only through a box (section 1's box, or a `.visual.js` in a folder item, section 7). Never static chart JSON, figures typed into a script or table cell, or fill marks.

This page is the shape of a visual item (chart, table, hero card, animation): one HTML file. The other seven types are folders: `piece-folders.md`.

- Edit only the item you work on: its header and the part between `<!-- ITEM:START -->` and `<!-- ITEM:END -->` (and `<style id="item-css">`).
- Read it up to `<script id="item-engine">` (Grep for the line); never read the engine.
- Run commands from the workspace root. The script contract: `design-library/support/chart-scripts.md`.

## 1. A chart, table, hero card or animation (a visual item)

```html
<!-- ITEM
id: CT-XX
type: chart
name: plain-bars
purpose: Use to compare one or more measures across groups: vertical bars with value labels and a legend.
from: analysis
data: label (text, one); value (number, one or more)
recipe: target: the overall figure the bars are read against
-->
...
<h2>Heading: what is measured, the period</h2>
<!-- ITEM:START -->
<div class="chart" data-visual>
<script type="text/x-visual">
const file   = "sample";
const label  = "group";
const value  = ["measure_a"];
const format = ",";

export default (rows, h) => ({ ...an ECharts option... });
</script>
<script type="application/json" data-rows>{"sample": [
 {"group": "Group A", "measure_a": 60},
 {"group": "Group B", "measure_a": 45}
]}</script>
</div>
<div class="key"><span><i></i>Value</span></div>
<p class="basis">What is measured, the period and the basis. Sample values.</p>
<!-- ITEM:END -->
```

- The script returns an ECharts option (chart), a draw function `(el) => {...}` (freeform chart) or `` h.html`...` `` (table, hero card, animation).
- Table, hero card, animation: the box is `<div data-visual>` (no `chart` class) and there is no `<h2>` outside; the heading and caption are in the script.
- `.key` is optional. Nothing else in the block.
- Fixed: `<!-- ITEM`, the header field names, `-->`, the two markers, `<div ... data-visual>`, both `<script>` types, `<p class="basis">`, `<div class="key">`.
- Never change: `id`, `type`, `from` (`presentation`, `analysis`, `dashboard`, `design-library`).
- Change: `purpose` (`save-item.js purpose <id> "<sentence>."`), `recipe` (`save-item.js recipe <id> "<line>"`), `data`, the script, the rows, the key, the basis.
- Rename with `save-item.js rename <id> <new-name>`, never by hand.
- `item-css` and `item-js` only when the visual needs them (a table's CSV button is `item-js`; an animation's motion is `item-css`).

## 2. The script's header

- Every line from the top to the first line that is not blank, not a `//` comment and not a header `const`.
- `const file = "sample";` and, for a second source, `const <name>_file = "<key>";`: `<key>` is a key of the sample rows.
- One const per slot of the data note: its name with `-` as `_`. Value: `"column"`, `["a", "b"]` or `null`.
- `format` (the `value` slot) and `<slot>_format`: a number format (`","`, `"$short"`, `".1%"`, `"month"`, `"text"`, `"{v} days"`).
- No other const. JSON on one line, double quotes.
- Sample columns are named for their role (`group`, `measure_a`), never a field (`region`, `month`).
- Lines 1 and 2 (`// <id> <name>, copied ...`, `// data: ...`) are not in the block: `item.js` adds them.
- A freeform chart that needs D3 and the like: nothing to write; the library is detected and its pinned urls load in the head (`LIBRARIES` in `design-library/support/item.js`).

## 3. The data note

`data: <name> (<kind>, <count>); ...`

- kind: `text`, `number`, `figure` (one value; the column's first is used).
- count: `one`, `one or more`, `optional`, `any`, `figure` (one value, a column's first: text boxes `figure (number, figure); figure_2 (text, figure)`, a masthead's `value (text, figure)`).
- Names: lowercase, hyphens or underscores, a role (`label`, `group`, `period`, `series`, `value`, `part`, `target`), never a field.
- One const per slot; one slot per const.
- `recipe:` only when Python must write a column first (a share, a running total, a median). The script never works out a figure a reader reads.

| Visual | Data note |
| --- | --- |
| One category, one value | `label (text, one); value (number, one)` |
| One label, several values | `label (text, one); value (number, one or more)` |
| A reference line | `...; target (figure, optional)` |
| An optional column | `...; prior (number, optional)` |
| A waterfall | `step (text, one); base (number, one); total (number, one); rise (number, optional); fall (number, optional)` + recipe for `base` |

## 4. Saving a visual from a project

`save-item.js report-section | chart --deck | dashboard-section` copies the project's `.visual.js`:

- header: `file = "sample"`, columns renamed to roles (`group`, `measure_a`), the `// data:` line (else guessed) as the data note;
- rows: 5 made-up round rows, no dates; a second source gets the same rows;
- body: unchanged, its quoted column names renamed;
- then `item.js check` and `run` on the new item.

Fix after it:

1. Words in the script that the library never uses are listed in a WARNING and recorded in `denylist.json`. Rewrite them as neutral wording (headings, captions, series names, comments).
2. Colours as `"var(--blue)"` strings or `h.theme`; no hex, no `rgb()`, no colour names, no font family.
3. A value a reader reads is a column, never a literal in the script.
4. Basis line: what is measured and how, generically, ending `Sample values.`
5. Under 6 KB printed (12 KB for a draw function).
6. `purpose` last, from the item as it now is.

A slide (`save-item.js slide`): its sentences become placeholders; each chart or table box becomes the library box of the item it names (that item's script and sample rows, never the project's rows). A box naming no library visual stops it: save that visual first (`chart --deck`). A static chart stops it: convert the deck first.

Not saved: an animation (`new animation`, then copy the script in).

## 5. When the check fails

`node design-library/support/item.js check <id>` or `build-index.js`.

| Message | Fix |
| --- | --- |
| `text outside the box, key and basis line` / `<tag> is not the box, its key or its basis line` | Delete it |
| `the block starts with the visual box` | `<div class="chart" data-visual>` (table, hero card: `<div data-visual>`) first in the block |
| `the box holds exactly one <script type="text/x-visual"> and one ... data-rows` | One of each, nothing else in the box |
| `the script holds "</script"` | Write `<\/script` |
| `no basis line` | Add `<p class="basis">` after the box |
| `the sample rows do not parse` | One JSON object: `{ "sample": [ {...}, ... ] }` |
| `no data note` | Add `data:` under `from:` (section 3) |
| `data note: "..." is not "<name> (<kind>, <count>)"` | Rewrite that slot |
| `data note: slot X named twice` | Rename one |
| `header: ...` (`its value is not JSON on one line`, `only ";" and a // comment may follow its value`, `const X is written twice`, `a source is a "string"`, `a number format is a "string"`, `a column is a "name", a ["list"] or null`, `no const file`) | Fix that line (section 2) |
| `const file is "x"; in the library it is "sample"` | `const file = "sample";` |
| `the sample rows hold no "f"` | Add key `f` to the rows, or drop the `*_file` const |
| `slot X has no const x in the script's header` | Add the const, or remove the slot from the note |
| `const k must be a "column" / a ["list"] of columns / a "column" or null` | Match the slot's count |
| `const k is not a slot in the data note` | Add the slot to the note, or delete the const |
| `const k names "c", not a column of the sample` | Use a column of the sample rows |
| `sample column c is named after a field` | Rename it for its role (`group`, `measure_a`) |
| `N sample rows; sample data is 4 to 6 rows` | Cut rows (hand-made items are exempt) |
| `colour "..." in the script (line n)` | `"var(--blue)"` or `h.theme` |
| `a font family in the script (line n)` | `h.theme.bodyFont` or `h.theme.headingFont` |
| `the script holds the sample text "x"` / `... the sample values of c` | Draw them from `rows` |
| `it fails on its sample: ...` | Fix the script; the message has the line |
| `on its sample: <check>` | The run and static checks below, on the sample |
| `node support/item.js prints N KB for it` | Cut under 6 KB (12 KB for a draw function) |
| `date "..."` | Use `Group A`, never a year or month and year |
| `"..." comes from the project it was copied from` | Replace that word |
| `slot X is named after a field` | Rename the slot everywhere in the item; a domain idea goes on `DOMAIN_SLOTS` in `build-index.js`, with the owner's agreement |
| `hard-coded colour ...` / `hard-coded font ...` / `font shorthand without a font token` | Tokens only: `var(--blue)`, `var(--body-font)` |
| `loads "..." from outside the item` | Remove that `src`, `href` or `url(...)` |
| `draws with X but does not load it` | Add the pinned urls from `LIBRARIES` to the head, or add the library's row there |
| `no visual script in its block` | Old form: convert the item to a visual script |
| `no "attaches:" line ...` / `no "fits:" line ...` | Animation header: `attaches:` figure, chart, table, blocks, steps; `fits:` deck, report, `deck, report` or `none: <why>` |
| `text under 11px that is not uppercase` | 11px or more; only an uppercase label is smaller |
| `line height under 1.25 on body text` | 1.25 or more |
| `transition: all in "..."` | Name the properties |
| `bouncy easing ...` | cubic-bezier values within 0 to 1; `ease-out` |
| `... lacks the text-wrapping lines` | Rebuild without `--skip` |
| `no purpose sentence` | `save-item.js purpose <id> "<sentence>."` |
| `a recipe without a data note` | Add the note, or delete the recipe |
| `the box in spot "s": <check>` / `the box N: <check>` | That box's script or rows, as the rows above; its data note is that of the item its `data-item` names |
| `a static chart ([data-echart]) shows data without a script` | Replace it with a box of a library visual item (section 7) |
| `an old freeform box ([data-draw])` | A box whose script returns a draw function |
| `data-when: ...` | Delete it; the control's `const shows` lists what it shows |
| `a text box is exactly one standard box` | The block is one `<div data-visual>` (script and one-row sample) |
| `a figure-n span` / `placeholder "{...}"` / `a WORD: marker` | Write the figure in the box's script (`h.format(h.first(rows, figure), format)`); delete the mark |
| `spot "chart" is not a box` | Slide: `<div data-spot="chart" data-item="<visual id>" data-visual-file="chart.visual.js">`. Layout: the place `{{chart}}`. Either: that item's script as `chart.visual.js` in the folder, its sample rows in `sample.json` |
| `the box in spot "s" names data-item="X", not a library chart, table or hero card` | Name an existing visual item; none fits: make the CT or TB item first |
| `typed figure "x" in a table cell` | Show the table through a TB item's box. (Figures in a slide's text, bullets, figure and headline spots are sample wording and pass) |
| `spot "s" is empty` | Type its sample text |
| `the period place is typed text` / `a masthead's other boxes name the library ...` / `has no place of its own` | `{{period}}` is a box: `period.visual.js`, the masthead's own script (its `data:` note in `item.md`). Any other box: its own `.visual.js` and place (`figure`, `chart`), `item.md` naming the library visual it came from (`boxes: figure=HC-15`) |
| `no <place> place` (shell) | Add `{{masthead}}`, `{{controls}}`, `{{sections}}`, `{{footer}}`; a menu or tabs: an empty `data-nav` element |
| `its js does not rebuild on item:layout` / `does not fire item:tab` | As SH-02 and SH-03's js |
| `control "n": control.js does not open with name, shows, rows` / `its js does not apply shows` | The three consts at the top of `control.js`, then the applying js (as any CL item) |

Checks printed after `on its sample:` (also `item.js run`, and `check:` lines in a build):

| Check | Fix |
| --- | --- |
| `MANUAL: <what> (line n)` | Do it, delete the line |
| `k is null: give it a <kind> column of <file>` | Give the const a column, or make the slot `optional` |
| `column "c" is not in <file> (its columns: ...)` | Use one of those columns |
| `const k is "%" but c reaches N` / `... holds fractions` / `... is "month" but c holds numbers` | Match the format to the values: `.1%` shows 0.052 as 5.2% |
| `const k: "..." is not a number format` | Use one of the formats in section 2 |
| `typed figure "x" in the script (line n)` | Take it from a column |
| `sample wording "w" left in (...)` | Write your own words (outside the library only) |
| `no rows in <file>` | Give the source rows |
| `the script returned nothing` / `returned a list` | Return an option, a draw function or `h.html` |
| `the option has no series` / `series N has no type` / `series N has no data` | Fix that series |
| `N series; a chart reads 4 at most` | Stack them or show fewer |
| `series N has M points; a chart reads 12` (24 for periods, 5 for a pie) | Group the rest, or use quarters |
| `the script failed: <message> (line n)` | Fix the script |

## 6. Confirm

1. `node design-library/support/item.js check <id>`: no problems.
2. `node design-library/support/item.js run <id>`: `checks: none`.
3. `node design-library/support/item.js shot <id> --out <scratch folder>/<id>.png`, then Read the picture: it shows what the source showed, on sample values.
4. A fill test on a made-up CSV in a scratch folder: `node design-library/support/item.js script <id> --file data/x.csv --data <csv> --col label=g --col value=v` prints the script with no `STOP:`.

## 7. Other types

Themes, shells, mastheads, controls, slides, layouts and text boxes are folders, not one file: `references/piece-folders.md`.

- A box in one of them is a `<spot>.visual.js` file in the folder (sections 2 and 3 apply to it) with its sample rows in `sample.json`. Where it sits: in a slide, `<div data-spot="chart" data-item="CT-35" data-visual-file="chart.visual.js"></div>`; in a layout or masthead, the place `{{chart}}`, `{{period}}`. `data-item` (slide) or `item.md`'s `boxes:` line names the library visual the script came from, and the box passes that item's data note.
- No typed figure in a `<td>`; text spots are sample wording, and the box's sample labels match their words.
- `item.js files <id>` lists what a tool copies; `item.js run <id>` runs each box.
- The check messages of section 5 that name a spot, a masthead, a shell or a control apply to the folder's files.
