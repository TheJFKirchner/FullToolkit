# Get a section's numbers out

What this does
1. Runs one section's calculation and prints one of its tables, or its metrics, as CSV or JSON.
2. With `--out`, writes it to a file instead: CSV or JSON.
   An Excel hand-out is not made here: write the CSV, then the `excel-work` skill's `make-a-workbook.md` turns it into a workbook.
3. Separately, a section can save its full table as a CSV beside the report on every build (`EXPORT`).
   Nothing else is saved.

Step 1: see what a section returns (in the report folder)
  python run.py list
  -> each section's file, then its tables with their columns, and its metric names

Step 2: get it out
  python run.py data paid_by_region by_region --out data/paid_by_region.csv

  | Part | Where it comes from |
  | --- | --- |
  | `paid_by_region` | the section's name (from its file name `sN_<name>.py`, or `list`) |
  | `by_region` | one of its tables, as `list` prints them; `metrics` for its figures; left out, every table |
  | `--out data/....csv` | where to write, `.csv` or `.json`; left out, it prints |
  | `--json` | JSON instead of CSV when printing |

  A table another step reads goes in `data/`; a file handed to people, in `exports/`. For Excel: the `excel-work` skill.
  A full list every build: in the section file add  EXPORT = ["by_region"]  ; the report links the CSV.

If a part is missing
  No section of that name: it prints the sections and their tables, then stops.
  A section with several tables and none named: it lists them; name one.

Step 3: check it
  Open the file, or read what printed: the columns match the section's table and the rows its data.
  For a deck or dashboard, use these numbers; do not retype them.
