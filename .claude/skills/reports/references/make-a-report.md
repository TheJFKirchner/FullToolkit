# Start a new report

What it makes
- `reports/<name>/` under the folder it runs from: `page-map.json`, `report.py`, `run.py`, `page/` (theme, fonts, frame, masthead, settings), `host-runtime.js`, `host.css`, `host-motion.js`, `sections/_shared.py`.
- `page-map.json` filled with the title and the three `page/` files; `report.py` with the question, reader and sources. No path to the library is saved.
- Starts with theme TH-01 and its paired font set, masthead MH-03, shell SH-01.
- With `--map`, one row for the folder in the project map (`## Map` in the project's `CLAUDE.md`); the main conversation completes the row; report it under `built:`.

Step 1: agree what to build (one message, one yes)
- The question, the reader, the answer in a sentence, one line per section (its point, its visual).
- Told "just do it": skip the yes; list what you assumed when you hand over.

Step 2: create the folder (from the project folder)
- Run it from the project folder. From the workspace root the script is `.claude/skills/reports/scripts/new_report.py` (give its full path).
```
python <workspace root>/.claude/skills/reports/scripts/new_report.py may-claims --title "Why paid claims rose in May" --question "Why did paid claims rise in May?" --for "the finance lead" --source claims=data/claims.csv
```
| Part | Is |
| --- | --- |
| `may-claims` | a short name; a parent folder before it chooses where (default `reports`) |
| `--source name=file` | .csv .tsv .parquet .xlsx .sql; repeat for more |
| `--map <project>/CLAUDE.md` | only when the project has a map |
| `--theme TH-02` | optional; the library's `support/index/themes.md` |
| `--masthead MH-02` | optional page top; default MH-03 |
| `--library <folder>` | when the library is not found by itself; this run only |

- A `.sql` source needs `run_query(sql)` in `report.py`; ask how this machine connects; never write a password or connection string.

Step 3: see the data
- `python run.py list`: each source's columns, kinds and ranges.

Step 4: the answer and the sections
- `report.py` `ANSWER`: `headline` (one sentence) and `basis` (which date, against what, data through when). Figures: `{section_name.metric:$short}`.
- Page top: its words are in `page-map.json` (`title`, `description`, `prepared_by`, `date`, `logo`); a period from the data: `change-theme-or-layout.md`.
- One section per point: `add-a-chart.md`. Words with figures: `change-a-section.md`.
- The "How this was made" footer is written by the tool. Leave it.

Step 5: build and look
- `python run.py report`, then `python run.py shot`. `check:` lines are things to fix; `STOP:` names the file and the fix.
- No sections yet: the page builds as a shell, with a `check:` line.
