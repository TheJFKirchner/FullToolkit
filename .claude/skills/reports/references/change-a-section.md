# Change a section

- A section is two files: `sections/sN_<name>.py` (calculation, words) and `sections/sN_<name>.visual.js` (the visual). A second box: `sN_<name>.visual-2.js`.
- `python run.py list` names them; a dev label (`S5`, `S5.chart`) is found the same way (`dev-mode.md`).
- Where the section sits on the page is its line in `page-map.json`, not here.
- Nothing runs until you build.

The `.py` (shortened)
```
DESCRIPTION = "Paid amount by month, CT-35 plain-line"    # what `list` shows
def paid_by_month(src, params): ...                       # returns tables and metrics
TITLE = "Paid peaked at {largest:$short} in {largest_label}"   # figures are {metric} placeholders
BULLETS = ["**Latest:** {latest_label}, {latest:$short}."]     # up to 3
LAYOUT = "above"                                          # side, flip, above, below, or a library layout (LY-04, its markup in sN_<name>.frame.html)
BASIS = "Comes from claims data, January to December 2026; denied claims left out"
KEY, HEIGHT, EXPORT, LABEL, MOTION, CSS, SCRIPT            # optional
```

The `.visual.js`
```js
// CT-35 plain-line, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "by_month";              // the table the calculation returns; a data file; "s1_x::<table>"; "s1_x::metrics"
const label  = "month";                 // columns, by slot
const value  = ["paid", "allowed"];
const format = "$short";                // value slot's number format; or {"paid": "$short", "allowed": ","}; <slot>_format for another

export default (rows, h) => ({ ... });  // an ECharts option, a draw function, or h.html`...`
```
- It reads rows and shows them; it adds, sorts and works out nothing a reader reads. A total, share, plan line or fit is a column made in the calculation.
- Colours: `"var(--blue)"`. Numbers: `h.fmt(format)` in a formatter, `h.format(v, format)` in HTML. Column words: `h.title(c)`, or your own.
- `h.first(rows, col)`, `h.unique(rows, col)`, `h.html`, `h.theme`: the design library's `support/chart-scripts.md`.

Worked edits
- Another line: in the calculation `t["plan"] = t["paid"] * 1.05`; in the visual `const value = ["paid", "allowed", "plan"];`.
- A dashed series: in the script, `lineStyle: { type: "dashed" }` on that series (`c === "plan" ? ... : ...`).
- An axis name: `yAxis: { type: "value", name: "Paid per month", ... }`.
- A format: the visual's `format` const (axis, labels, tooltips, table cells); a map gives each column its own (`h.fmt(format, c)`, `h.format(v, format, c)`). A figure in the words has its own: `{largest:$,.0f}`, `{change:+$short}`.
- A second file: `const plan_file = "data/plan.csv";` then `files[plan_file]` in the script.
- Rows a control matches (`add-a-control.md`, `rows`): `data-value="${r[label]}"` on each `<tr>`.

Another library item in its place
```
python run.py swap s2_paid_by_type CT-34                 the section's visual
python run.py swap s2_paid_by_type CT-35 --spot chart-2  its second box
python run.py swap caveat HC-02 --slot value=share       a text box, by name
```
- Keeps `file` and every `*_file`, and each slot (with its format) the new item also has.
- Asks only for the new item's other slots: `--slot`, else a `MANUAL:` line.
- The old script goes to `<name>.visual.old.txt`: redo any hand edits, then delete it.
- A section's `CSS` and `SCRIPT` become the new item's (a section in a library layout keeps the layout's styles too); `KEY` stays (edit it by hand).

If something is off
- A column the table lacks: `check: ... column "x" is not in by_month (its columns: ...)`.
- A required const still `null`, a `// MANUAL:` line: a `check:` line with the line number until fixed.
- A typed figure in the script (`"$4.2M"`): a `check:` line; take it from a column.
- The script throws: the box shows `This chart failed: <message>`; the build (with Node) and `shot` print it.

Build and look
- `python run.py report`, then `python run.py shot` once all sections are in (twice at most).
