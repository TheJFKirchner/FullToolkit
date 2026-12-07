# Add a chart, table or hero card

What it writes
- `sections/sN_<name>.py`: the calculation (source to chart-ready table) and the words.
- `sections/sN_<name>.visual.js`: the library item's one file, sample dropped, its table and columns filled in at the top; its own styles (`export const css`) stay inside it.
- The section's id at the end of `sections` in `page-map.json`. `--after <section>` puts it after that section's whole row and any text below the row; `placed:` says where it went. Move it by moving the line.
- Needs Node.js. Building does not.

Step 1: pick an item
- The library is read only now, to copy from: `--library <folder>`; else `design-library` beside `.claude`, found upward from the report folder; else the map's `Design library:` line. Nothing is saved in the report.
- Lists: `support/index/charts.md`, `tables.md`, `hero-cards.md`. Pick by the point the section proves. One or two adds: pick from the list; three or more, or a new report with many visuals: `design-advisor`, when the brief says it was used.
- Only items with a visual script can be added (`node support/item.js <id>` prints a `script:` line).

Step 2: see its parts (in the report folder)
- `python run.py show CT-34`: its slots, the source columns that fit, a ready command.

Step 3: add it
```
python run.py add-section paid_by_type --use CT-34 --source claims --slot label=claim_type --slot value=paid_amount
```
| Part | Is |
| --- | --- |
| `paid_by_type` | the section name, lower_snake_case |
| `CT-34` | the item id |
| `claims` | a `report.py` SOURCES name (`python run.py list`) |
| `label`, `value` | the item's slots (`show`) |
| `claim_type`, `paid_amount` | columns of that source; a slot taking several: `value=paid_amount,allowed_amount` |

- Writes this visual (only the header is filled; the rest is the library's script):
```js
// CT-34 plain-bars, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "by_claim_type";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";

export default (rows, h) => ({ ... });
```
- `file`: the table the calculation returns. Or a data file (`"data/paid_by_type.csv"`, read from the project folder), another section's table (`"s1_paid_by_month::by_month"`) or its metrics as one row (`"s1_paid_by_month::metrics"`).
- `format`: guessed from the column (`--format value=.1%` to choose). Formats: `","`, `"$,"`, `"$cents"`, `"short"`, `"$short"`, `".1%"`, `"month"`, `"text"`, `"{v} days"`, `"+"` before any.
- Library not found: the command stops; add `--library <folder>` to it (each add command).
- A hero card: one card (the value column's total, `--label "..."` for its label). `change`, `status`, `note` are MANUAL lines in the `.py`. No bullets needed.

Shaping options
| Option | When |
| --- | --- |
| `--period quarter` / `year` | a date column labels the rows (default month) |
| `--top 10` | many groups; keeps the largest |
| `--by product` | one series per group of another column |
| `--agg mean` / `count` | an average or a count, not a sum |
| `--where status=paid` | only some rows (`>=`, `<=` too) |
| `--compare paid_date=2026-04,2026-05` | two periods or values side by side; a waterfall's columns |

Columns worked out first (a recipe)
- `show` marks a slot "worked out for you" or "work this out first".
- Worked out for you: the calculation gets the line (CT-08 low and gap, CT-22, CT-24, TB-08, CT-06 with `--compare`).
- Work this out first: the column goes in as placeholder data with a `MANUAL:` line naming the line in the `.py`. Replace it with the recipe's sum; the visual never works a figure out.

What it prints
- `STOP: column "paid" is not in claims (its columns: ...)`: a wrong column; nothing written.
- `MANUAL:` work left (a required slot with no column, a placeholder column). `info:` an optional slot left out. `note:` a slot the item lacks, ignored.
- The visual's header and the words to write (`TITLE`, `BULLETS`, `BASIS`).
- `placed:` where the section went in the page.
- `controls:` a dropdown that shows and hides sections lists this one under no option, so it shows under every option. Which options it joins is the user's call: report it as `concern:`. The build repeats it as a `warning:` until it is listed.

Step 4: build and look
- `python run.py report`, then `python run.py shot` once all sections are in (twice at most).
- `check:` lines: sample wording left, `MANUAL:` lines, typed figures, a format that does not suit its column, a missing column.
- `warning:` lines: too many series or points. Information only; nothing to fix unless the chart reads badly. With Node on the path the build also runs each script (its run checks); without it, `shot` and dev mode show them.
- `check: thin section:` a TITLE with no figure, or no BULLETS. `check: wording:` words to change.
- Write each section's own `"question"` in its `.py` (the page lists them under "What each section answers"); `check:` warns on a generated or repeated one. Reword it and delete the `# reword:` comment beside it: the check looks for that comment, not the wording.
- Then reword `TITLE`, `BULLETS`, `BASIS` in the `.py`, and any heading or caption text in the `.visual.js`.

A chart drawn with D3, Chart.js and the like
- Same command. The script returns a draw function `(el) => { ... }`; its `// loads:` line lists the library files the page loads once.
 
Words or a motion on it
- A text beside it: `add-a-summary-or-note.md`. A motion: `add-an-animation.md`. A retired item or `--layout` stops with the replacement named.
