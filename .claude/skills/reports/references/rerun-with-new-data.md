# Rebuild a report with new data

What this does
1. Loads each input named in `load.py` again, runs `prepare/`, runs every table again and rewrites the
   report page `<folder name>.html` in the report folder. One command; there is no separate load step.
2. Every figure in the words and every visual is drawn from the new data; the words and the visual scripts do not
   change. A visual reading a `data/` file: rerun the script that writes it first.

Step 1: put the new data where the report reads it
  Replace the file an input points at (same name, same columns), or change its path in `load.py` `TABLES`.
  Paths are relative to the report folder.

Step 2: check the new data and the settings
  python run.py status
  -> each loaded table's rows, columns and date ranges: compare them with the old ones
  A new period: give it on every command, `--set <name>=<value>`, as the report's `rerun-steps.md` says.
  A threshold that moved: its named constant in the topic's calculations file.

  | Part | Where it comes from |
  | --- | --- |
  | the input file | `load.py` `TABLES` (name = path) |
  | the period | a `SETTINGS` value in `load.py`; `--set <name>=<value>` overrides it for one run |
  | a threshold | a named constant in `calculations/<topic>.py` |

If a part is missing
  An input file not found: the build stops and names the path it tried; repoint it in `TABLES`.
  A column a table uses is gone: every section drawing that topic stops with one line naming the file; fix that file.
  A section now has no rows: its figures come out empty and its chart blank; check the period.

Step 3: build and look
  python run.py report --set <name>=<value>
  python run.py shot
  -> reread the answer, each headline, note and basis: the numbers updated, the words did not. A section that now
     points the other way means rewriting its words, and maybe `ANSWER` in `report.py`.
  A new question is a new report folder, not a rerun.
  In a rerun project (plan says `Rerun: yes`) the new period, as the plan names it, is a new version: copy the delivered
  `<folder name>.html` into `versions/<period>/<folder name>-<period>.html`; the version folder holds only the copy handed out.
  A rerun of the same version, or a wording change to the latest version's report, overwrites that version's copy and records nothing. An earlier version's files are never touched once delivered.
  With `Rerun: in place` nothing is copied: the report is rebuilt where it is.
  A report with commentary and versions: set `"version"` in `page-map.json` to the new version before the build (`report-basics.md`, "The map").
  The build stops when that version has no commentary words file yet: say so in your reply; the main conversation starts it.
