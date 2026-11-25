# Analysis toolkit workspace

A Claude Code workspace with the analysis toolbox and the brain installed. Open a session in this folder and the skills and agents below load by themselves.

- `.claude/` holds the skills and agents. They are the working copies: edit them here.
- `CLAUDE.md` tells every session and subagent what is installed, what it needs and where project files go.
- `.claude/output-styles/main-agent-instructions.md` is the "Main Agent Instructions" output style: how the main conversation records facts, uses `braincite.md` and picks a skill. `.claude/settings.json` turns it on at the start of every session; subagents do not get it.
- `design-library/` and `brain/` sit beside `.claude/`, where the skills look for them.

## Skills

Each is a folder in `.claude/skills/`. The analysis, presentation and dashboard skills hold a short overview `SKILL.md` and one page per action in `references/`.

| Skill | What it does |
| --- | --- |
| [toolbox](.claude/skills/toolbox) | Starts a project: a short talk, the map in the project's `CLAUDE.md`, a plan |
| [analysis](.claude/skills/analysis) | Explores data in the conversation; a short HTML report when asked, its sections added from the design library |
| [findings](.claude/skills/findings) | Keeps `findings.md`: cited results against the plan |
| [dashboard-commentary](.claude/skills/dashboard-commentary) | Dashboard text across many filters or refreshes |
| [dashboard](.claude/skills/dashboard) | Starts a dashboard or changes one: sections added from the design library, then edited |
| [presentation](.claude/skills/presentation) | Builds a reveal.js deck; slides and charts added from the design library |
| [brain-cite](.claude/skills/brain-cite) | Lists the wiki pages worth reading for an ask, in `braincite.md` |
| [brain-file](.claude/skills/brain-file) | Files recorded session facts into personal wiki pages |
| [brain-ingest](.claude/skills/brain-ingest) | Pulls facts from documents in the wiki's `personal/raw/` and files them |
| [brain-promote](.claude/skills/brain-promote) | Moves picked lines from a personal page to the team page |

## Agents

Each is one file in `.claude/agents/`.

| Agent | What it does |
| --- | --- |
| [commentary-generator](.claude/agents/commentary-generator.md) | Writes `commentary.json` for the dashboard-commentary skill |
| [design-librarian](.claude/agents/design-librarian.md) | Saves visuals the user likes into the design library, following the library's `ITEM-SHAPE.md` |
| [graphic-designer](.claude/agents/graphic-designer.md) | Suggests which library items suit a report, deck or dashboard being planned (reads the index only) |
| [brain-context-analyst](.claude/agents/brain-context-analyst.md), [brain-extractor](.claude/agents/brain-extractor.md), [brain-filer](.claude/agents/brain-filer.md), [brain-promoter](.claude/agents/brain-promoter.md) | Do the reading and writing for the brain skills |

## Other folders

| Folder | What it is |
| --- | --- |
| [design-library](design-library) | Shared slides, charts, tables, hero cards, animations, layout pieces and themes; open `index.html` to see them all. Its own `CLAUDE.md` has the rules |
| [brain](brain) | `scripts/wiki_index.py`, which lists every wiki page for the brain agents |
| [cosmo-overview](cosmo-overview) | A small static website introducing Cosmo; open `index.html` in a browser |
| [test-wiki](test-wiki) | A made-up sample wiki (team and personal pages, templates, rules, raw documents, session facts and a sample project) for trying the brain skills |
| [plans](plans) | Build plans not yet carried out |

## Set up (once per machine)

1. Fill the two `<...>` places: the wiki root in `.claude/output-styles/main-agent-instructions.md`, and in `CLAUDE.md` a dashboards folder outside OneDrive and every other synced folder.
2. Install what the skills you use need (table below).
3. Build the brain index: `python brain/scripts/wiki_index.py "<wiki root>"`. It prints how many pages it listed.

The wiki must already have:

| Path in the wiki | Holds |
| --- | --- |
| `team/`, `personal/` | Pages |
| `team/templates/` | One `.md` per page template |
| `team/rules.md`, `personal/rules.md` | Page rules |
| `team/tags.md`, `personal/tags.md` | Allowed tags |
| `personal/raw/session-facts/` | Facts waiting to be filed |

## What each skill needs

| Skill | Needs |
| --- | --- |
| analysis | Python with pandas; pyarrow for kept or `.parquet` sources; openpyxl for `.xlsx` sources and Excel exports; Edge or Chrome for screenshots |
| dashboard | Node.js; Python 3.10+ with fastapi, uvicorn, duckdb, pyarrow, pandas; Edge or Chrome for screenshots |
| presentation | Node.js; Edge or Chrome for screenshots |
| design-library | Node.js to save items or rebuild the index |
| brain skills | Python |
| Reports, decks, library items | Internet when opened: the chart library loads from a CDN |
| Agents | Sign-in that allows the `sonnet` and `haiku` models |

## First use

1. "New project": toolbox asks a few questions, writes the map and plan.
2. Ask a question of the data: analysis explores in the conversation.
3. "Write it up": analysis builds a report.
4. "Add that to the findings": findings records it with its source.
5. "Save that chart": design-librarian copies it into the design library.

## Changing the toolkit

- Skills and agents: edit them in `.claude/`.
- Design library: edit items in `design-library/`, then run `node build-index.js` there. Never edit the files the build writes (`index.md`, `index/`, `index.html`, `host.css`).
- Cosmo site: edit the pages in `cosmo-overview/`, then run `node build-single.mjs` there to rebuild `cosmo.html`.
