# Analysis toolkit workspace

A Claude Code workspace with the analysis toolbox and the brain installed. Open a session in this folder and the skills and agents below load by themselves.

- `.claude/` holds the skills and agents. They are the working copies: edit them here.
- `CLAUDE.md` tells every session and subagent what is installed, what it needs, where project files go, and the form of a `rerun-steps.md`: the small file every report, deck, dashboard and project keeps saying how to run it again.
- `.claude/output-styles/main-agent-instructions.md` is the "Main Agent Instructions" output style: how the main conversation keeps the session document and the project log, uses `braincite.md`, and plans work and assigns it to sub-agents. It does not read scripts or write code itself. `.claude/settings.json` turns it on at the start of every session; subagents do not get it.
- `design-library/` and `brain/` sit beside `.claude/`, where the skills look for them.

## Skills

Each is a folder in `.claude/skills/`. The reports, presentation and dashboard skills hold a front page for the main conversation and reference pages for builders.

| Skill | What it does |
| --- | --- |
| [work-new-project](.claude/skills/work-new-project) | Starts a new project: profiles the data handed over and searches the wiki, then runs the interview |
| [work-grill](.claude/skills/work-grill) | The interview for any piece of work: asks in rounds, then settles the plan. Holds the interview and output templates (the dashboard plan has a "Says" column) |
| [work-build](.claude/skills/work-build) | Shows the brief for sign-off, then assigns each item to a builder sub-agent and checks what comes back. A simple request starts here with a one-row brief |
| [reports](.claude/skills/reports) | Builds a short HTML report from data. A builder adds a section by copying a design-library file in and editing it by hand, or writes its own in the same shape. The tool only builds, checks, lists, takes pictures, runs dev mode and converts older reports. `page-map.json` holds the title, the order of sections, where each control sits and a one-line purpose per section (the storyline). Every figure comes from data, never typed. Start from `reports/starter-report`, copied whole. The front page is for the main conversation; a builder reads a basics page and the page for its job |
| [commentary](.claude/skills/commentary) | Written commentary on a report, deck or dashboard: what each piece is for, the words of each version kept in their own file, and regenerating them. A later version never overwrites an earlier one |
| [excel-work](.claude/skills/excel-work) | Reads an Excel workbook into one markdown map that any agent can use in place of the workbook, or makes an Excel hand-out in the house style |
| [ask-cosmo](.claude/skills/ask-cosmo) | A casual walk-through for someone new: what to type and what happens when you do. It explains only and starts nothing. You start it yourself with `/ask-cosmo`, alone or with a topic or question |
| [cosmo-setup](.claude/skills/cosmo-setup) | First-time setup by interview: who you are, what you work on and where your wikis live; also changes an existing setup. You start it yourself with `/cosmo-setup` |
| [dashboard](.claude/skills/dashboard) | Starts or changes a dashboard: Python only, no build, no internet; a section is a folder of `visual.js`, `settings.json` and `data.py`, filters are lines in `page-map.json`, and one `run.py` builds, checks, runs dev mode and exports one offline HTML file. Pieces are copied from the design library and edited by hand. `page-map.json` keeps a one-line purpose per section, and the list shows which filters change each chart. A fast filter narrows the loaded data on each click; a slow filter (such as "data as of") switches between saved copies of the data, pulled ahead of time, so a click never starts a pull. Every figure comes from data. Start from `dashboard/starter-plain`, copied whole |
| [presentation](.claude/skills/presentation) | Builds a reveal.js deck from data. A deck folder holds `presentation.html`, `slides/` and `support/`. A builder copies a slide or chart from the design library and edits it by hand, or writes its own. `page-map.json` holds the title, the order of slides and a one-line purpose per slide (the storyline). Slide effects and click-by-click builds exist but are used only when asked. Every figure comes from data. Start from `presentation/starter-deck`, copied whole; `convert` brings an older deck over |
| [design-library-maintenance](.claude/skills/design-library-maintenance) | Upkeep of the design library: write an item by hand, add a theme, rename or retire an item, rebuild the gallery and indexes. The rebuild fails anything oversized, anything holding real-looking data or project words, and any reused id. Not needed to use the library |
| [dev-mode](.claude/skills/dev-mode) | The only way into dev mode for a report, deck or dashboard: labels on every piece, marked and checked text, source cards. Its three reference pages live here. Not for building or changing content |
| [offline-html](.claude/skills/offline-html) | Checks whether a report or deck opens as one file with no internet; if not, packs it into a single-file copy and tests it with the network cut off |
| [brain-cite](.claude/skills/brain-cite) | Lists the wiki pages worth reading for an ask, in `braincite.md` |
| [brain-file](.claude/skills/brain-file) | Files session documents into personal wiki pages, links them, updates each project page and marks the documents filed |
| [brain-ingest](.claude/skills/brain-ingest) | Files the documents waiting in the personal wiki's `raw/` and the hand-written notes in `raw/notes/`. Notes and all but very large documents are read whole by the filer; only a very large document (over about 10,000 words or 20 PDF pages) is first cut down to its facts. A file that cannot be opened stays where it is |
| [brain-promote](.claude/skills/brain-promote) | Moves a whole personal page to the team wiki, after flagging anything on it that does not belong there |

## Agents

Each is one file in `.claude/agents/`.

| Agent | What it does |
| --- | --- |
| [builder-sonnet](.claude/agents/builder-sonnet.md) | Builds work with several steps that needs judgement: a script, a data asset, a report section; hands back check lines as printed and writes no claim the figures do not support |
| [builder-haiku](.claude/agents/builder-haiku.md) | Does mechanical work with a known answer: a rename, a reformat, the same edit across files |
| [reader](.claude/agents/reader.md) | Answers one question about a script or a project's files in a few bullets; read-only |
| [commentary-generator](.claude/agents/commentary-generator.md) | Fills one version's commentary words file from the commentary shell, for the commentary skill |
| [commentary-auditor](.claude/agents/commentary-auditor.md) | Optional: retraces generated commentary and reports what it believes is wrong; changes nothing |
| [design-librarian](.claude/agents/design-librarian.md) | Saves visuals the user likes into the design library by hand, following `.claude/skills/design-library-maintenance/references/item-shape.md` |
| [design-advisor](.claude/agents/design-advisor.md) | Advises on the visuals for a planned report, deck or dashboard: the library item for each point, other ways to show it, controls that could link the visuals, and a starting point for anything the library lacks, summary and note items, and fit limits (reads the index only; the user decides) |
| [brain-context-analyst](.claude/agents/brain-context-analyst.md), [brain-extractor](.claude/agents/brain-extractor.md), [brain-filer](.claude/agents/brain-filer.md), [brain-promoter](.claude/agents/brain-promoter.md) | Do the reading and writing for the brain skills |

## Other folders

| Folder | What it is |
| --- | --- |
| [design-library](design-library) | Shared pieces to copy from (183 items): slides; two slide effects; charts, tables, hero cards and six animated charts; motions added to a visual a project already has; text boxes; mastheads; one frame; controls and nav (tabs or rail); themes with a paired font set; card frames. A finished project holds no link back to the library: a piece is copied once and edited in the project. Open `gallery.html` to see everything, with search, filters and sorting; `support/` holds the scripts and text indexes; rules and upkeep are in the `design-library-maintenance` skill |
| [brain](brain) | Four scripts in `scripts/`: `filing.py`, which prepares and finishes a filing run (it sizes and routes each waiting file and never overwrites a file in `processed/`); `sessions.py`, which finds session documents not yet filed and marks them filed; `wiki_index.py`, which lists every page of one wiki for the brain agents; `wiki_move.py`, which moves wiki pages into folders from an approved list |
| [cosmo-overview](cosmo-overview) | A small static website introducing Cosmo; open `index.html` in a browser |
| [test-wiki](test-wiki) | A made-up sample team wiki and personal wiki (pages, templates, rules, raw documents, a session document and a sample project) for trying the brain skills |
| [sample-project](sample-project) | A made-up claims project with one report, one deck and one dashboard, kept in git; new toolkit features, dev mode first, are tried here (its `CLAUDE.md`, "Try it") |
| [plans](plans) | Build plans, and the orchestration test (to run in a new conversation, with its made-up data and checks), and `export-tests/`: four unattended test scenarios, a driver that runs them as headless sessions with a stand-in user, and scripts that analyse their cost |
| [trial-decks](trial-decks) | A side-by-side trial of two versions of the sample deck, one built with the deck guidance (`with-guidance`) and one without (`without-guidance`), so the two can be compared; open each `presentation.html` in a browser |

## Set up (once per machine)

1. Type `/cosmo-setup`. It asks who you are, what you work on and where your wikis go, writes that to `CLAUDE.local.md` (your own file, never shared), and sets up your brain. Until then the brain skills use the test wiki named in `CLAUDE.md`.
2. Install what the skills you use need (table below).
3. Build the brain index, once per wiki: `python brain/scripts/wiki_index.py "<team wiki>"`, then the same for the personal wiki. Each prints how many pages it listed and writes `brain-work/index.md` in its wiki (git-ignored).

The two wikis must already have:

| Path | Holds |
| --- | --- |
| Team wiki | Pages, `rules.md`, `tags.md` |
| Team wiki `templates/` | One `.md` per page template, including `project.md` for project pages (without it, brain-file skips them) |
| Personal wiki | Pages, `rules.md`, `tags.md` |
| Personal wiki `raw/` | Documents waiting for brain-ingest; `processed/` holds them afterwards |
| Personal wiki `raw/notes/` | Your own notes, waiting for brain-ingest; filed ones move to `processed/` too |
| Personal wiki `raw/sessions/` | Session documents, one per session (`<date>-<short-name>.md`: Goal, Facts, Corrections, Gaps, Outcome, and `filed: true` once filed), plus `unfiled.md` for lines to try again |

To see what is waiting: `python brain/scripts/sessions.py list "<personal wiki>"`.

## What each skill needs

| Skill | Needs |
| --- | --- |
| reports | Python with pandas; pyarrow for kept or `.parquet` sources; openpyxl for `.xlsx` sources and Excel exports; Edge or Chrome for screenshots |
| dashboard | Python 3.10+ with fastapi, uvicorn, duckdb, pyarrow, pandas; Edge or Chrome for screenshots; no internet needed |
| presentation | Node.js; Edge or Chrome for screenshots |
| design-library | Node.js to rebuild the gallery and indexes |
| brain skills | Python |
| Reports, decks, library items | Internet when opened: the chart library loads from a CDN |
| Agents | Sign-in that allows the `sonnet` and `haiku` models |

## First use

1. "New project": work-new-project profiles the data, then work-grill interviews you and settles the plan.
2. Ask for some analysis: work-build agrees a brief with you, then a builder runs it and reports the figures.
3. "Write it up": reports builds a report.
4. "Note that": the main conversation adds one line, with where it comes from, to the Notes in the project's plan. Takeaways are otherwise not written down: they live in the report, deck or dashboard that shows them, and the figures stay in the script's output.
5. "Save that chart": design-librarian copies it into the design library.

## Changing the toolkit

- Skills and agents: edit them in `.claude/`.
- Design library: edit items in `design-library/items/` (a `.visual.js` file, a single `control.js` or `nav.js`, or a folder for a theme, masthead, motion, slide or text box), then run `node .claude/skills/design-library-maintenance/scripts/build-index.js` from the repo root. Never edit what the build writes (`gallery.html`, `support/index.md`, `support/index/`, `support/host.css`).
- Cosmo site: edit the pages in `cosmo-overview/`, then run `node build-single.mjs` there to rebuild `cosmo.html`.
