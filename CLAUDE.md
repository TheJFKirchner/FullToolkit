# Workspace instructions

Read by every session and subagent in this repo. How the main conversation behaves (recording facts and decisions, `braincite.md`, planning work and assigning it to sub-agents) is not here: it is the output style `.claude/output-styles/main-agent-instructions.md`, loaded at session start.

## Wikis
- Your own wikis: `CLAUDE.local.md`, made by `cosmo-setup`, never shared. The lines below are the sample wiki, used only when that file has none.
- Team wiki: `test-wiki/team`
- Personal wiki: `test-wiki/personal`
- Wiki templates: `test-wiki/team/templates`
- Wiki pages link with wiki links only: `[[name]]`. Session documents and saved queries too.
- Notes from the wiki app, in the personal wiki: `raw/notes/open/` while being written (never ingested), `raw/notes/` once wrapped. Its note templates: `templates/notes/`, never page templates.

## Sample projects
- Not in this repo. On the author's own computer they sit in the folder `Toolkit Samples`, beside this repo's folder. No other computer and no cloud session has them.
- `Toolkit Samples/sample-project/`: a made-up claims project with one report, one deck and one dashboard. New toolkit features are tried here first, on that computer. Also there: `trial-decks/`, `test-runs/`.
- A builder working there is given the design library's place: the `Design library:` line of that project's map.
- Its data is invented. Nothing in it is a finding about real claims, and nothing from it goes into a wiki or a real project's logs.
- How to open each output in dev mode: its own `CLAUDE.md`, "Try it".

## Terms
- Fact: holds beyond this project: how a shared source behaves, what a term means, what is true of a client or group whatever the project, how a team or a block of business does something ("the reserving team uses a 12-month lag"). Never something decided for this work.
- Takeaway: what a figure means for the project. It lives in the report, deck, dashboard or export that shows it and is recorded nowhere else in the project. The session document's Findings keep the ones that answer the ask. "Note that" puts one line in the plan's Notes.
- Built: a durable thing created or changed, and what it is for.
- Decision: a choice made for this work, and why.
- An item can be more than one; routine activity and small changes are none of them.
- Record little: a table supports one or two takeaways, never one per group, metric or combination.
- A source note on a page is one line: what data, what period, what was left out ("Comes from claims data, January to December 2026; denied claims left out"). One per table or set of figures, never one per figure.
- No project log ids, script names or file paths on any page.

## Analysis toolkit

### Installed
- Skills: `.claude/skills/`. Agents: `.claude/agents/`. Both at the root of this repo.
- Reference: `.claude/reference/`. How reports, decks, dashboards, design library items, Excel files and scripts are built. A builder's own page names the page to open first. The main conversation opens it only in live mode.
- Never open a file that holds fonts (`fonts.css`, `theme-fonts.css`, any `.css` in a font set). They hold whole fonts and are huge. Copy them.
- `design-library/` and `brain/`: beside that `.claude` folder.
- `connection-code/`: beside them. The one way to a database: `python connection-code/run_sql.py`. A table is queried only once it is onboarded (`new-table`): it has a data dictionary with its PHI columns confirmed.
- `wiki-app/`: beside them. A desktop app that shows the wikis (pages, links, search) and takes notes. No AI in it. How it works: its `README.md`. Before changing it: its `CLAUDE.md`.
- These are the working copies: edit them here.
- A finished project holds no link back to `design-library/`: pieces are copied from it by hand and edited in the project. A project's shared drawing code is refreshed only when asked.
- A report, a deck and a dashboard are written the same way: one map (`report.json`, `deck.json`, `dashboard.json`), one JSX file per section or slide with a permanent id (`S4`), analysis scripts in `analysis/`, and a `tool/` folder copied in once. A section copies between a report and a dashboard unchanged.
- Making the data and analyzing it are separate. `pipeline/` makes the project's data files, when new data arrives. An output's `analysis/` works out what it shows from them: in a dashboard, again on every filter change.
- Every number is worked out in Python, in an analysis script. A section or slide only shows.

### Needed before first use (once per machine)
- Reports, decks, dashboards: Python 3.10+ (each output's `requirements.txt`) and Node.js. `npm install` once in each output's folder.
- Excel: openpyxl for `.xlsx` inputs and Excel exports.
- SQL: `sqlglot` (`pip install sqlglot`), and each database's own connector library.
- The checks and pictures: Chrome or Edge.
- The wiki app: Python 3.11+. Its first start installs its own packages: internet, once.
- A built report or deck opens with no internet. Looking through the design library's gallery: internet.
- Agents: a sign-in that allows the `sonnet` and `haiku` models.
- No environment variables, with one exception: a database's sign-in settings, in `connection-code/.env`. Never committed, never opened by an agent; the user fills it in by hand. Every other setting lives in its output's own files.

### Project layout
- A project's own map (the `## Map` in its `CLAUDE.md`) says where its things are and where a new one goes. The map wins over the table below.
- The table: the default for a new project, and for a kind of thing the map has no row for yet.
- A new thing goes where the map puts that kind of thing. No row for it: the default below, and the folder gets a map row.
- Inside a report, deck or dashboard folder nothing is moved or renamed: its tool reads those files by name.
- A report, a deck and a dashboard may sit anywhere in the project. A deck names the outputs it borrows figures from by their place: move one, and that deck's map changes with it.
- A file or folder that a report, deck or dashboard reads or sits in is moved or renamed: run each such output's check afterwards, and fix every path it reports. Correct the map and each `refresh-steps.md` (how to run a thing again) in the same change.
- Folders appear only when they hold a file.

| Folder | Holds |
| --- | --- |
| `inputs/` | Files handed over, unchanged, even when one output uses them. A replacement keeps the name; add `Replaced <date>: <what changed>` to the map's `inputs/` row, which also states the data's window |
| `docs/` | Saved briefs: one file per interview, with its run plan and updates |
| `reports/`, `decks/` | One folder per report, per deck |
| `dashboard/` | One dashboard |
| `exports/` | Files handed out to people: Excel files and other tables. Nothing a script or another output reads |
| `data/` | Every table a script or query writes for something else to read: query results (parquet), a data asset, the data files every report, deck and dashboard shares. Never in git |
| `pipeline/` | Every script and query that makes a file in `data/`, one script per data file, and `refresh.py`, which runs them all in order |
| `analytics/` | Scripts and one-off queries, one per purpose, and code shared by more than one output |
| `versions/` | Rerun projects only. One folder per period: copies of what was handed out, named `<name>-<period>.<ext>`. Working copies stay in their own folders |

- Never anywhere: an empty folder, query results that no kept script or query writes, intermediate tables, scratch files.
- A file pulled once by hand and not rerun is an input: `inputs/`.

### Scripts
- One script per purpose: the thing someone asks to have run (the monthly analytics, the weekly analytics). In `pipeline/`: one per data file.
- A script may write several outputs or exports.
- Split when two parts serve different purposes, run on different schedules, or one would be run without the other.
- Never split by calculation: not one script for the mean, one for the minimum, one for the maximum.
- Code two scripts or two outputs share goes in `analytics/` and both import it.
- Name a script for its purpose.
- A rerun project's script takes the period as an argument from the first build.
- The script is the record of its figures. A figure a page or a note needs is one more metric in the kept script; no script is written just to record something.
- Line 1 of every script and query: a comment saying what it is for, 15 words at most. Reads, writes and how to run go on the lines under it.

### Project index
- `index.md` in a project folder lists every file with what it is: a script's line 1, a table's columns, a page's title. A report, deck or dashboard is one line that names its map.
- Make or refresh it: `python .claude/skills/work-build/scripts/project_index.py "<project folder>"`. Never edit it by hand.
- Looking for a file in a project: read `index.md`. Do not search the folders. Inside a report, deck or dashboard: its map, or `python tool/status.py`.
