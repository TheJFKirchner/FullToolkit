# Report basics

For every builder, whatever the job.
`<skill>` = `.claude/skills/reports`. `<lib>` = `design-library`. Commands run in the report folder.

## Data first, always

- Every figure on the page is worked out by a section's calculation, in Python, from a source named in `report.py`.
- A visual works nothing out: no sum, share, average, sort or filter in a `.visual.js`. It draws the table it is given.
- Every figure in a title, bullet or answer is a `{metric}` placeholder for a metric the calculation returns; in a text box, a `${...}` from its header's columns. Never typed.
- A number no source holds: the source gets it first. Never typed, never invented.
- Dev mode's marks and source cards read exactly this. A typed figure breaks them.

## The commands

```
python run.py report            builds <name>.html; prints check: lines to fix
python run.py check             the same checks, nothing written; exits 1 until nothing is left to fix
python run.py list              each source's columns and ranges; each section's purpose, note, tables, and its figures beside the source's
python run.py <section name>    one section's metrics and the first rows of its tables
python run.py data <section> [<table>]   a table as CSV
python run.py shot              pictures to a temporary folder, hidden; --no-picture: only page errors and layout faults
```

- Everything else is a file copy or an edit. No command adds, fills or restyles.
- A message names the file and the fix: do it, build again.
- Never edit `run.py`, `host-runtime.js`, `host-motion.js`, `host.css`, `<name>.html`, or a `"purpose"` line.

## report.py

- The question and the reader.
- `SOURCES`: a name for each data file (`"claims": "../../inputs/claims.csv"`; .csv .tsv .parquet .xlsx .sql; paths from the report folder). A `.sql` source needs `run_query(sql)`: ask how this machine connects; never write a password or connection string.
- `ANSWER`: `headline` (one sentence) and `basis`. Figures: `{section_name.metric:$short}`.
- `PARAMS`: this report's own periods and thresholds. Shared ones: `DEFAULTS` in `sections/_shared.py`.

## The map

`page-map.json`:

```json
{
  "title": "Paid claims by month and claim type",
  "description": "", "prepared_by": "", "date": "", "logo": "",
  "theme": "page/theme.css", "frame": "page/frame.html", "masthead": "page/masthead.html",
  "sections": ["text: summary", ["s1_paid_by_month:2", "s2_paid_by_type:1"], "s3_table"],
  "inside": { "caveat": "s3_table" },
  "purpose": { "s1_paid_by_month": "When paid peaked; opens the cost question." }
}
```

- `sections`: page order, top to bottom. A section: its file name without `.py`. `"text: <name>"`: a text box there.
- A nested list is one row, side by side. `:N` is a width share; none: equal. No row inside a row. A narrow window or print stacks a row.
- `inside`: a text box within a section: the text's name, then the section.
- `no_title`: `["s2_total"]`: sections that show no title and no number (a hero card that repeats it).
- `tabs` (optional): `[ { "label": "Paid", "sections": ["s1_paid_by_month"] } ]`. Every tab section is also in `sections`, which sets the order. A section in no tab: above the tabs.
- `title`, `description`, `prepared_by`, `date`, `logo`: the page top's words. Empty: closes up.
- `purpose`: the storyline, kept by the main conversation. Name a new section's files by its `purpose` name.
- `version` (optional): `"2026-11"`: the version this build is. It names the commentary words file read, `commentary/2026-11.json`. Set it only as the brief or the rerun steps say.
- Move: move the name. Drop: delete the name (and from any control's options and any `inside` line), then the files.
- The look, control and motion lines: `change-the-look.md`.

## A section: two files

`sections/sN_<name>.visual.js`:

```js
// CT-34 plain-bars, copied from the design library. Edit freely.
// note: Paid amount by claim type, largest first. One bar per type.
// data: label (text, one); value (number, one or more)
const file   = "by_type";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";
```

- Line 1: where it came from. Your own: `// own`.
- `file`: the table its calculation returns. Or another section's: `"s1_paid_by_month::by_month"`, its metrics as one row `"s1_paid_by_month::metrics"`, or a data file from the project folder.
- One const per column the body reads.
- `format`: `,` `$,` `$cents` `short` `$short` `.1%` `month` `text` `{v} days`, `+` before any. Per column: `const format = {"paid": "$short", "claims": ","};`.
- The body draws. Colours as `"var(--blue)"`, never hex.
- A piece copied from the library, filled in (never open the `.preview.html` beside it):
  - `file`, each column const, `format`.
  - Delete its library-only blocks: `sample`, and any of `notesText`, `basisLine`, `keyHtml`, `wrapHtml`.
  - Replace its `// Use for` line with your `// note:` lines. Leave the other comment lines.

`sections/sN_<name>.py`:

```python
# Paid amount by claim type, largest first.
# note: Sums paid claims by claim type, largest first, for the bars beside it.
def paid_by_type(src, params):
    df = src("claims")
    df = df[df["status"] == "paid"]
    t = df.groupby("claim_type", as_index=False)["paid_amount"].sum()
    t = t.sort_values("paid_amount", ascending=False).reset_index(drop=True)
    m = {"total": t["paid_amount"].sum(), "largest": t["paid_amount"].iloc[0], "largest_label": t["claim_type"].iloc[0]}
    return {"question": "How much was paid for each claim type?", "tables": {"by_type": t}, "metrics": m, "notes": ""}

TITLE = "{largest_label} claims paid {largest:$short} of the {total:$short} paid"
BULLETS = ["**Leader.** {largest_label} claims paid {largest:$short}."]
BASIS = "Comes from claims data, October 2024 to September 2026; paid claims only"
```

- The function is named after the file: `sN_<name>.py` holds `def <name>(src, params)`.
- `src("<a SOURCES name>")` gives the data. It returns `question` (one sentence, the section's own), `tables` (a name to a DataFrame), `metrics` (each one value) and `notes`.
- `TITLE`: required; states the finding with a figure or a value from the data. `BULLETS`: up to three; a section with a chart or table has them. `BASIS`: one line: what data, what period, what was left out.
- Optional: `LAYOUT` (`"side"` text left, `"flip"`, `"above"`, `"below"`), `HEIGHT = 420`, `EXPORT = ["by_type"]` (its table as a CSV beside the report).
- Figure formats in the words: `{largest:$short}`, `{share:.0%}`, `{count:,}`, `{change:+$short}`.

## Notes

- `.visual.js`: `// note:` lines under line 1. `.py`: `# note:` lines under its line 1.
- Two or three sentences: what it shows or works out, the source it reads and what it leaves out, anything unusual.
- The piece changes: rewrite its note.

## Words

- One point per section, one visual.
- No column names, codes, company names, log ids, script names or file paths where the reader sees them.
- A missing part never blocks: the section goes in with a `# MANUAL:` line saying what is missing; the check names it.
- Commentary, `[[C1]]` where a bullet or sentence goes: the `commentary` skill. A sentence with a figure and a judgement: split it; the figure sentence is a `{metric}` sentence, the judgement is commentary.

## Check and look

- `list` prints a `figures:` line per table: its row count and each number column's total, beside the same total taken straight from the source. They agree, or the line says which rows the section left out; say so in your reply.
- A table that mixes units (figure tiles), or a column that repeats one value on every row: its total means nothing; compare the figure itself.
- `check:` lines are things to fix. `warning:` lines are information.
- A dropdown that shows and hides sections lists a new section under no option: report it as `concern:`; which options it joins is the user's call.
- No purpose for a section: say so in your reply; do not write one.
- Pictures: `shot`, once after all sections are in; twice at most. Only when your "Pictures" rule allows one.
