# Get a section's numbers out

What this does
1. Runs one section's table and prints its rows, or its figures, as CSV or JSON.
2. With `--out`, writes it to a file instead: CSV or JSON.
   An Excel hand-out is not made here: write the CSV, then the `excel-work` skill's `make-a-workbook.md` turns it into a workbook.
3. Separately, a section can save its table as a CSV beside the report on every build (the map's `export`).
   Nothing else is saved.

Step 1: see what a section returns (in the report folder)
  python run.py status
  -> each section, the table it draws with its columns, and its figure names

Step 2: get it out
  python run.py data paid_by_region --out data/paid_by_region.csv

  | Part | Where it comes from |
  | --- | --- |
  | `paid_by_region` | the section, by its id (`s3_paid_by_region`) or its id without the `sN_` |
  | a second word | left out: the rows of the table the section draws; `metrics`: its figures; a table's name: that table of the same topic |
  | `--out data/....csv` | where to write, `.csv` or `.json`; left out, it prints |
  | `--json` | JSON instead of CSV when printing |

  A table another step reads goes in `data/`; a file handed to people, in `exports/`. For Excel: the `excel-work` skill.
  Every build: add the section's id to `export` in the map  "export": ["s3_paid_by_region"]  ; the report links the CSV.
  A deck reads a report's table the same way, by section and table name: renaming either breaks the deck.

If a part is missing
  No section of that name: it prints the sections and their tables, then stops.

Step 3: check it
  Open the file, or read what printed: the columns match the section's table and the rows its data.
  For a deck or dashboard, use these numbers; do not retype them.
