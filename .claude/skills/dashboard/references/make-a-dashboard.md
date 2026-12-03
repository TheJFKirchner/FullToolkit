# Make a new dashboard

1. Agree the plan (one message, one yes): who, questions, tabs, each section (claim, library item), filters. Told "just do it": list what you assumed.
2. Folder: `dashboard` inside the project; the project map's `dashboard/` row wins. Never in OneDrive or another synced folder: use the workspace dashboards folder, `<dashboards folder>/<project>/` (ask if unknown).
3. Make it (the folder must not exist):

```
python "<this skill>/tools/setup.py" "C:/work/claims/dashboard" --title "Claims watch" --source "Claims extract; paid months" --theme TH-01 --library "<design library>"
```

| Option | Is |
| --- | --- |
| `--title`, `--source` | page title (kept in `page-map.json`); the "Source:" line (else check warns) |
| `--theme` | from the library's `support/index/themes.md`; TH-01 when unsure |
| `--description`, `--prepared-by` | optional masthead words; kept in the map |
| `--masthead MH-02`, `--shell SH-01` | optional; default MH-04 and the starter's own tab row. Tabs or a side rail: `npm run nav` after |
| `--library` | the design library folder, full path; always give it |

- It copies the starter, writes `page-map.json` (title, the three files, no tabs yet), `Src/theme.css`, `Src/Shell/masthead.html` and its period box (the frame is the starter's tab row), the chips and slow-filter controls, and `dashboard.config.json`; runs `npm install` and `check`.
- No Node, or no Python 3.10+ with fastapi, uvicorn, duckdb, pyarrow, pandas: it says which.
- "TO DO: no design library found": `npm run theme -- TH-01 --library "<design library>"` in the new folder.

4. `PLAN.md` in the dashboard folder: the plan given, word for word, or:

```
# Plan: Claims watch
For: finance leads. Questions: is paid cost rising, where.
| Tab | Section | Claim | Item | Table |
| Overview | Paid by month | Paid rose in spring | CT-35 | claims |
| Filters: Line of business (whole dashboard, column line_of_business) |
```

5. Project map row: `| dashboard/ | Claims watch for finance. Data: inputs/claims.csv. Refresh: replace it, npm run pipeline, npm run check. |`
6. `npm run check` (warnings about no data or sections are expected). Next: `add-data-and-filters.md`, then `add-a-section.md`.
