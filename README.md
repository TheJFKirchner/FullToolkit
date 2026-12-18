# Analysis toolkit workspace

A Claude Code workspace with the analysis toolbox and the brain installed. Open a session in this folder and the skills and agents below load by themselves.

- `.claude/` holds the skills, the agents and the reference folder. They are the working copies: edit them here.
- `CLAUDE.md` holds the few rules every session and subagent needs: where the wikis are, the database and font rules, the default folder layout for a project (a project's own map in its `CLAUDE.md` decides where things go there), and how scripts are split.
- `.claude/output-styles/main-agent-instructions.md` is the "Main Agent Instructions" output style: how the main conversation keeps the session document and the project log, uses `braincite.md`, and plans work and assigns it to sub-agents. It does not read scripts or write code itself. `.claude/settings.json` turns it on at the start of every session; subagents do not get it.
- `.claude/reference/` is what a builder sub-agent reads: how a report, a deck, a dashboard, a design library item, an Excel file and an analysis script are built. The builder's own page names the page to open first, and it opens only the pages its job needs. The main conversation opens it only in live mode.
- `design-library/` and `brain/` sit beside `.claude/`, where the skills and the reference pages look for them.
- `connection-code/` sits beside them: the one way to a database. Its single script, `run_sql.py`, runs a query only on a table that has been onboarded, and refuses any query or result that names a column marked as PHI. Sign-in settings live in its `.env` file, which is never committed.

## Skills

Each is a folder in `.claude/skills/`. Skills are for the main conversation. What it asks before a report, deck, dashboard, Excel file or data pipeline is built is that thing's own skill, whose page is the interview. How each is built is not in the skill: it is in the reference folder, below.

| Skill | What it does |
| --- | --- |
| [work-new-project](.claude/skills/work-new-project) | Starts a new project: profiles the data handed over and searches the wiki, then runs the interview |
| [work-grill](.claude/skills/work-grill) | The interview for anything new: asks in rounds, then settles the brief. Once it is clear what is being made, it loads that thing's own skill (below); a deliverable with none uses its fallback page |
| [dashboard](.claude/skills/dashboard) | The interview for a dashboard, new or changed: what to read first and what to ask. Also for a report made from a dashboard: one HTML file to send, with the dashboard's filters narrowed to a few values |
| [report](.claude/skills/report) | The interview for a report, new or changed |
| [deck](.claude/skills/deck) | The interview for a slide deck, new or changed |
| [excel](.claude/skills/excel) | The interview for an Excel workbook: one made or changed, or one someone handed over to be understood |
| [data-pipeline](.claude/skills/data-pipeline) | The interview for a data pipeline, new or changed: tables built in a database for anyone to use, refreshed by a job (Databricks by default). Settles the final table first, then its sources, names, size, how it refreshes and whether it can be rebuilt from history |
| [work-build](.claude/skills/work-build) | Shows the brief with its numbered steps for one yes, saves the brief in the project's `docs/` folder, then sends each step to a builder sub-agent and tells you what was made. A tiny change skips it: the main conversation sends one builder directly |
| [commentary](.claude/skills/commentary) | Written commentary on a report, deck or dashboard. Its page is the interview for a piece; the steps (add a piece, a new version, regenerate, audit) are on a second page opened only when one is run. A later version never overwrites an earlier one |
| [live-mode](.claude/skills/live-mode) | On the user's ask, the main conversation builds in place of a builder sub-agent, reading the reference pages itself. Changes only who builds; stays on until the user says "live mode off" |
| [new-database](.claude/skills/new-database) | Adds a database: its connection file and its page in the personal wiki. You start it yourself with `/new-database`, and fill in the sign-in settings by hand |
| [new-table](.claude/skills/new-table) | Onboards a table so it can be queried: makes its data dictionary from the column names and types, never the values, and has you confirm which columns are PHI. You start it yourself with `/new-table` |
| [new-metric](.claude/skills/new-metric) | Defines a metric in the wiki: what it measures, its formula, its source, who decided it and the ways it may be worked out. Starts by itself when a request needs a metric with no page, where you choose to define it or go on with a one-off marked unvalidated; or start it with `/new-metric`. Also converts an older metric page, or changes a definition, when you ask |
| [new-query](.claude/skills/new-query) | Saves a query to the wiki as a source of truth, with what it is for, what it is tied to and its parameters marked. You start it yourself with `/new-query` |
| [ask-cosmo](.claude/skills/ask-cosmo) | A casual walk-through for someone new: what to type and what happens when you do. It explains only and starts nothing. You start it yourself with `/ask-cosmo`, alone or with a topic or question |
| [cosmo-setup](.claude/skills/cosmo-setup) | First-time setup by interview: who you are, what you work on and where your wikis live; also changes an existing setup. You start it yourself with `/cosmo-setup` |
| [dev-mode](.claude/skills/dev-mode) | The only way into dev mode for a report, deck or dashboard: labels on every piece, source cards, marked and checked text, rewording by clicking. One page for all three. Not for building or changing content |
| [offline-html](.claude/skills/offline-html) | Checks whether any HTML page opens as one file with no internet; if not, packs it into a single-file copy and tests it with the network cut off. Reports and decks built by the toolkit are already one offline file |
| [create-documentation-map](.claude/skills/create-documentation-map) | Builds or updates a one-page picture of how something fits together, for a senior reader: a project, a method, a process, who relies on whom. An interview settles what to show, and the categories are made for that map, never preset; a short script draws one HTML file that opens with no internet. You start it yourself with `/create-documentation-map` |
| [brain-cite](.claude/skills/brain-cite) | Lists the wiki pages worth reading for an ask, in `braincite.md` |
| [brain-file](.claude/skills/brain-file) | Files session documents into personal wiki pages, links them, updates each project page and marks the documents filed. Offered once when a session's work is done; runs only on your yes. Anything it would add that nobody said is shown to you as a suggestion, never written |
| [brain-ingest](.claude/skills/brain-ingest) | Files the documents waiting in the personal wiki's `raw/` and the hand-written notes in `raw/notes/`. Notes and all but very large documents are read whole by the filer; only a very large document (over about 10,000 words or 20 PDF pages) is first cut down to its facts. A file that cannot be opened stays where it is |
| [brain-promote](.claude/skills/brain-promote) | Moves a whole personal page to the team wiki, after flagging anything on it that does not belong there |
| [test-scenarios](.claude/skills/test-scenarios) | For the toolkit's author: hands ordinary jobs to the real builder sub-agents on throwaway copies of the sample project, then reports from each one's saved record how many turns and tokens it took, which pages it read, what it ran and what went wrong. Says what it will run and waits for a yes first |

## Reference

`.claude/reference/` is read by builders, never loaded as a skill. Each page describes how a thing is built, so a builder can work out its own job from it.

| Folder | What it describes |
| --- | --- |
| [dashboard](.claude/reference/dashboard) | A dashboard: its files, its map (`dashboard.json`), its filters, and `export.md`: a report made from it by a small script, as one offline HTML file in the project's `exports/`. `starter/` is the folder a new one is copied from; its `reports/example.py` is the script a report starts from |
| [register](.claude/reference/register) | The register (the `register` folder at the top, your own, never shared, with one folder per project and one inside it per item): one page saying how to register an item: the steps, what its entry holds, the two rules (one refresh button, a line saying which period it holds) and what each type usually gets. Read by the builder when you say "register this" |
| [report](.claude/reference/report) | A report: one HTML file that opens with no internet. `starter/` is the folder a new one is copied from |
| [deck](.claude/reference/deck) | A slide deck (reveal.js): slides, build steps and motion. `starter/` is the folder a new one is copied from |
| [pipeline](.claude/reference/pipeline) | The scripts that make a project's data files, shared by its reports, decks and dashboards, and the one refresh that runs them. `starter/` is the folder a new project's is copied from |
| [data-pipeline](.claude/reference/data-pipeline) | The SQL steps, checks and job that build tables in a database. `starter/` is the folder a new one is copied from; its `run.py` runs the steps, stops a load that was already done, checks, backs up, publishes, logs, and can rebuild the asset from history |
| [shared](.claude/reference/shared) | What all three have in common: a section file, an analysis script (what a chart shows, worked out from the data), commentary, the look (theme, fonts, masthead, tabs or rail), the three levels of check (none, one piece, full), the `refresh-steps.md` file that says how to run a thing again, and `migration.md`, read only for a migration |
| [design-library](.claude/reference/design-library) | The design library: how it is laid out, how to use an item, how to add one, how a chart is written |
| [excel](.claude/reference/excel) | Making an Excel hand-out in the house style, and mapping a workbook someone handed over |
| [analysis](.claude/reference/analysis) | A kept analysis script and a data profile |

## Agents

Each is one file in `.claude/agents/`.

| Agent | What it does |
| --- | --- |
| [builder-sonnet](.claude/agents/builder-sonnet.md) | Builds work with several steps that needs judgement: a script, a data asset, a section, a slide, a design library item, a rerun. Finds its own way through the reference folder, runs only what its handoff names, and takes the simplest route when the pages do not cover a job |
| [builder-haiku](.claude/agents/builder-haiku.md) | Looks things up in the data: a figure, or a profile of the files handed over. Changes nothing |
| [reader](.claude/agents/reader.md) | Answers one question about a script or a project's files in a few bullets; read-only |
| [commentary-generator](.claude/agents/commentary-generator.md) | Fills one version's commentary words file from the commentary shell, for the commentary skill |
| [sql-analyst](.claude/agents/sql-analyst.md) | Writes a query from the wiki's table pages and data dictionaries, saves it as a `.sql` file and confirms it runs, without ever seeing a value. For a metric it reads the metric's page first and returns the parts, not the ratio. Also does the reading and writing for `new-database`, `new-table` and `new-query` |
| [commentary-auditor](.claude/agents/commentary-auditor.md) | Optional: retraces generated commentary and reports what it believes is wrong; changes nothing |
| [design-advisor](.claude/agents/design-advisor.md) | Advises on the visuals for a planned report, deck or dashboard: the library item for each point, other ways to show it, controls that could link the visuals, and a starting point for anything the library lacks, summary and note items, and fit limits (reads the index only; the user decides) |
| [brain-context-analyst](.claude/agents/brain-context-analyst.md), [brain-extractor](.claude/agents/brain-extractor.md), [brain-filer](.claude/agents/brain-filer.md), [brain-promoter](.claude/agents/brain-promoter.md) | Do the reading and writing for the brain skills. `brain-filer` also writes the metric pages for `new-metric` |

## Other folders

| Folder | What it is |
| --- | --- |
| [design-library](design-library) | Shared pieces to copy from (183 items): slides; two slide effects; charts, tables, hero cards and six animated charts; motions added to a visual a project already has; text boxes; mastheads; one frame; controls and nav (tabs or rail); themes with a paired font set; card frames. A finished project holds no link back to the library: a piece is copied once and edited in the project. Every item is one `.jsx` file with its sample rows inside it; only mastheads, the shell and themes or font sets that carry a font are folders. Open `gallery.html` to see everything, with its pictures inside it, search, filters and sorting; `support/` holds the shared code, the build and one list per type; how to use it and how to add to it are in `.claude/reference/design-library/` |
| [brain](brain) | Four scripts in `scripts/`: `filing.py`, which prepares and finishes a filing run (it sizes and routes each waiting file and never overwrites a file in `processed/`); `sessions.py`, which finds session documents not yet filed and marks them filed; `wiki_index.py`, which lists every page of one wiki for the brain agents; `wiki_move.py`, which moves wiki pages into folders from an approved list |
| [wiki-app](wiki-app) | A desktop app that shows your wikis (a file tree, each page, a graph of how pages link, search) and takes your notes. A finished note waits in the personal wiki for brain-ingest. No AI in it. Start it with `WikiApp.cmd` (Windows) or `WikiApp.command` (Mac); its own README says how it works |
| [control-panel](control-panel) | A page on your own computer that lists everything you have registered (dashboards, reports, decks, hand-outs, data pipelines) grouped by project, and runs each again with a button, without opening an editor. A button under "Run" runs its commands directly, no AI; one under "With Claude" starts a Claude Code session and shows its questions in the page. Each item has one refresh button, and its card shows when it was last run and with what values. "Keep as final" copies what the item hands out into the project's `versions` folder under the period (or a name you type), one file or several, with an optional note. The card lists the kept versions per deliverable, each a link with when it was built and kept and what it was run with; a rerun never changes a kept copy. Its "Running" view lists everything on this computer that is listening on a port (dashboards, dev servers), with a link to open each and a Stop for your own. It only runs what is registered: building and fixing stay in Claude Code. Start it with `ControlPanel.cmd` (Windows) or `ControlPanel.command` (Mac); on Windows, run `MakeShortcut.cmd` once to make a "Control Panel" shortcut you can pin. `keep.py` (the keep command) and `check_register.py` (checks a register entry) sit beside it. Python only, nothing to install |
| [cosmo-overview](cosmo-overview) | A small static website introducing Cosmo; open `index.html` in a browser |
| [test-wiki](test-wiki) | A made-up sample team wiki and personal wiki (pages, templates, rules, raw documents, a session document and a sample project) for trying the brain skills. `/cosmo-setup` copies its templates and rules into a new wiki |
| [plans](plans) | Build plans, and the orchestration test (to run in a new conversation, with its made-up data and checks), and `export-tests/`: four unattended test scenarios, a driver that runs them as headless sessions with a stand-in user, and scripts that analyse their cost |

The sample projects (a made-up claims project with a report, a deck and a dashboard, and the trial decks) are not in this repo: they are kept on the author's own computer only, in a folder beside it.

## Set up (once per machine)

1. Type `/cosmo-setup`. It asks who you are, what you work on and where your wikis go, writes that to `CLAUDE.local.md` (your own file, never shared), and sets up your brain. Until then the brain skills use the test wiki named in `CLAUDE.md`.
2. Install what you will use needs (table below).
3. Build the brain index, once per wiki: `python brain/scripts/wiki_index.py "<team wiki>"`, then the same for the personal wiki. Each prints how many pages it listed and writes `brain-work/index.md` in its wiki (git-ignored).

The two wikis must already have:

| Path | Holds |
| --- | --- |
| Team wiki | Pages, `rules.md`, `tags.md` |
| Team wiki `templates/` | One `.md` per page template. The nine the skills need: `project`, `database`, `table`, `table-group`, `dictionary`, `hub`, `metric`, `methodology`, `concept` |
| Personal wiki | Pages, `rules.md`, `tags.md` |
| Personal wiki `raw/` | Documents waiting for brain-ingest; `processed/` holds them afterwards |
| Personal wiki `raw/notes/` | Your own notes, waiting for brain-ingest; filed ones move to `processed/` too |
| Personal wiki `raw/notes/open/` | Notes still being written in the wiki app. brain-ingest does not see them until you press Wrap note |
| Personal wiki `templates/notes/` | Note templates you make in the wiki app |
| Personal wiki `raw/sessions/` | Session documents, one per session (`<date>-<short-name>.md`: Goal, Facts, Corrections, Gaps, Outcome, and `filed: true` once filed), plus `unfiled.md` for lines to try again |

To see what is waiting: `python brain/scripts/sessions.py list "<personal wiki>"`.

## What each thing needs

| For | Needs |
| --- | --- |
| A report, dashboard or deck | Python 3.10+ with the packages in the output's `requirements.txt`; Node.js, and `npm install` once in each output's folder; Edge or Chrome for the checks and pictures |
| Excel files | Python with `openpyxl` |
| Database queries | Python with `sqlglot`, and each database's own connector library |
| design-library | Node.js to rebuild the gallery and indexes |
| brain skills | Python |
| wiki-app | Python 3.11+. Its first start installs its own packages (internet, once) |
| The library's gallery | Internet when opened. A built report or deck needs none |
| Agents | Sign-in that allows the `sonnet` and `haiku` models |

## First use

1. "New project": work-new-project profiles the data, then work-grill interviews you and settles the plan.
2. Ask for some analysis: work-grill settles a brief with you, work-build shows the run plan, then a builder runs it and reports the figures.
3. "Write it up": a builder builds a report, from the report pages in the reference folder.
4. "Note that": the main conversation adds one line, with where it comes from, to the Notes in the project's plan. Takeaways are otherwise not written down: they live in the report, deck or dashboard that shows them, and the figures stay in the script's output.
5. "Save that chart": a builder copies it into the design library.

## Changing the toolkit

- Skills, agents and reference pages: edit them in `.claude/`. To see how the builders cope with a change: the test-scenarios skill.
- Design library: edit items in `design-library/items/` (one file per item; a folder only for mastheads, the shell and font-carrying themes or font sets), then run `node design-library/support/build-index.js` from the repo root. To check one item alone first: add `--only <id>`. Never edit what the build writes (`gallery.html`, `support/index.md`, `support/index/`, `support/host.css`).
- Cosmo site: edit the pages in `cosmo-overview/`, then run `node build-single.mjs` there to rebuild `cosmo.html`.
