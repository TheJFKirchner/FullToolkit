# Workspace instructions

Read by every session and subagent in this repo. How the main conversation behaves (recording facts and findings, `braincite.md`, planning work and assigning it to sub-agents) is not here: it is the output style `.claude/output-styles/main-agent-instructions.md`, loaded at session start.

## Wikis
- Team wiki: `test-wiki/team`
- Personal wiki: `test-wiki/personal`

## Analysis toolkit

### Installed
- Skills: `.claude/skills/`. Agents: `.claude/agents/`. Both at the root of this repo.
- `design-library/` and `brain/`: beside that `.claude` folder.
- These are the working copies: edit them here.

### Needed before first use (once per machine)
- Reports: Python with pandas; pyarrow for kept or `.parquet` sources; openpyxl for `.xlsx` sources and Excel exports.
- Dashboards: Node.js; Python 3.10+ with fastapi, uvicorn, duckdb, pyarrow, pandas.
- Decks, design library: Node.js.
- Screenshots: Edge or Chrome. Opening a report, deck or library item: internet (charts load from a CDN).
- Agents: a sign-in that allows the `sonnet` and `haiku` models.
- No environment variables anywhere; settings live in each output's own files.

### Synced folders
- Workspace dashboards folder, outside OneDrive and every synced folder: `<path>`. `dashboard` puts dashboards for projects in a synced folder there.

### Project layout
Folders appear only when they hold a file. Other names only if the user asks.

| Folder | Holds |
| --- | --- |
| `inputs/` | Files handed over, unchanged, even when one output uses them. A replacement keeps the name; add `Replaced <date>: <what changed>` to the map's `inputs/` row |
| `reports/`, `decks/` | One folder per report, per deck |
| `dashboard/` | One dashboard. Its own `Exports/` holds only its offline HTML files |
| `exports/` | Excel files and other tables handed out |
| `pipeline/`, `data/` | A data asset |
| `analytics/` | Scripts, one per purpose, and code shared by more than one output |

- Never anywhere: an empty folder, saved query results, intermediate tables, scratch files.

### Scripts
- One script per purpose: the thing someone asks to have run (the monthly analytics, the weekly analytics, the data load).
- A script may write several outputs or exports.
- Split when two parts serve different purposes, run on different schedules, or one would be run without the other.
- Never split by calculation: not one script for the mean, one for the minimum, one for the maximum.
- Code two scripts share goes in `analytics/` and both import it.
- Name a script for its purpose.
