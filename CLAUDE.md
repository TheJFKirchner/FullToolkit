# Workspace instructions

Read by every session and subagent in this repo. How the main conversation behaves (recording facts and decisions, `braincite.md`, planning work and assigning it to sub-agents) is not here: it is the output style `.claude/output-styles/main-agent-instructions.md`, loaded at session start.

## Wikis
- Your own wikis: `CLAUDE.local.md`, made by `cosmo-setup`, never shared. The lines below are the sample wiki, used only when that file has none.
- Team wiki: `test-wiki/team`
- Personal wiki: `test-wiki/personal`
- Wiki templates: `test-wiki/team/templates`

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
- `design-library/` and `brain/`: beside that `.claude` folder.
- These are the working copies: edit them here.
- A finished project holds no link back to `design-library/`: pieces are copied from it by hand and edited in the project. A project's shared drawing code is refreshed only when asked.
- A report, a deck and a dashboard are written the same way: one map (`report.json`, `deck.json`, `dashboard.json`), one JSX file per section or slide with a permanent id (`S4`), one Python file per data table holding its figures, and a `tool/` folder copied in once. A section copies between a report and a dashboard unchanged.
- Every number is worked out in Python, in a table file. A section or slide only shows.

### Needed before first use (once per machine)
- Reports, decks, dashboards: Python 3.10+ (each output's `requirements.txt`) and Node.js. `npm install` once in each output's folder.
- Excel: openpyxl for `.xlsx` inputs and Excel exports.
- The checks and pictures: Chrome or Edge.
- A built report or deck opens with no internet. Looking through the design library's gallery: internet.
- Agents: a sign-in that allows the `sonnet` and `haiku` models.
- No environment variables anywhere; settings live in each output's own files.

### Project layout
- A project's own map (the `## Map` in its `CLAUDE.md`) says where its things are and where a new one goes. The map wins over the table below.
- The table: the default for a new project, and for a kind of thing the map has no row for yet.
- A new thing goes where the map puts that kind of thing. No row for it: the default below, and the folder gets a map row.
- Inside a report, deck or dashboard folder nothing is moved or renamed: its tool reads those files by name.
- A report, a deck and a dashboard may sit anywhere in the project. A deck names the outputs it borrows figures from by their place: move one, and that deck's map changes with it.
- A file or folder that a report, deck or dashboard reads or sits in is moved or renamed: run each such output's check afterwards, and fix every path it reports. Correct the map and the refresh steps in the same change.
- Folders appear only when they hold a file.

| Folder | Holds |
| --- | --- |
| `inputs/` | Files handed over, unchanged, even when one output uses them. A replacement keeps the name; add `Replaced <date>: <what changed>` to the map's `inputs/` row, which also states the data's window |
| `reports/`, `decks/` | One folder per report, per deck |
| `dashboard/` | One dashboard. Its own `data/` holds the tables its refresh writes |
| `exports/` | Files handed out to people: Excel files and other tables. Nothing a script or another output reads |
| `data/` | Every table a script or query writes for something else to read: query results (parquet), a data asset, the tables a deck, report or dashboard is filled from |
| `pipeline/` | Every script and query of a data asset, always here |
| `analytics/` | Scripts and one-off queries, one per purpose, and code shared by more than one output |
| `versions/` | Rerun projects only. One folder per period: copies of what was handed out, named `<name>-<period>.<ext>`. Working copies stay in their own folders |

- Never anywhere: an empty folder, query results that no kept script or query writes, intermediate tables, scratch files.
- A file pulled once by hand and not rerun is an input: `inputs/`.

### Scripts
- One script per purpose: the thing someone asks to have run (the monthly analytics, the weekly analytics, the data load).
- A script may write several outputs or exports.
- Split when two parts serve different purposes, run on different schedules, or one would be run without the other.
- Never split by calculation: not one script for the mean, one for the minimum, one for the maximum.
- Code two scripts share goes in `analytics/` and both import it.
- Name a script for its purpose.
- A rerun project's script takes the period as an argument from the first build.
- The script is the record of its figures. A figure a page or a note needs is one more metric in the kept script; no script is written just to record something.
- Line 1 of every script and query: a comment saying what it is for, 15 words at most. Reads, writes and how to run go on the lines under it.

### Refresh steps
- `refresh-steps.md`: how to run a thing again. One in every report, deck and dashboard folder; one at the project's top level for its scripts and data assets.
- Written at the first build, by whoever builds the thing. A change that alters a step, a setting or what is supplied: correct the file in the same change.
- One screen at most. Commands exactly as run. No figures, no findings.

```markdown
# Refresh steps: <name>

- Supply: <what a person provides each run: a file and where it goes, the period or version>
- Settings: <each named value, where it is set, what it is now; or none>
- First: <what is rerun before this, linked to its refresh steps; or none>

1. <what the step does>: `<command>`, from `<folder>`. Writes <what>.
2. ...

- Updates: <what a rerun changes>
- Stays: <what it never changes: hand-written words, earlier versions>
```

- The top-level file: one numbered list per purpose (the monthly analytics, a data asset), in the order they depend on each other.
- A file never lists what is run after it: First lines and the map give the order.
- A version (a period, a "data as of" value): a Supply value, never typed into Settings. Setting it is a step (a report or deck: `"version"` in its map; a period: `--set` on the refresh command).
- Every step is a command a builder can run as written. Never "open it and look": the look is the thing's check command.
- A step only a person can do: starts "By hand:".
- Commentary the agent writes: its own step, "Regenerate the commentary", placed after the steps that refresh what it reads. The main conversation does that step.
- A rerun project's deliverable: the last step copies what is handed out into `versions/<period>/`.
- A check only where the command does not show it worked: end the step `Check: <what to look at>`.

### Project index
- `index.md` in a project folder lists every file with what it is: a script's line 1, a table's columns, a page's title.
- Make or refresh it: `python .claude/skills/work-build/scripts/project_index.py "<project folder>"`. Never edit it by hand.
- Looking for a file in a project: read `index.md`. Do not search the folders.
