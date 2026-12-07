# Home (`index.html`)

Title: **Cosmo**

Opening paragraph:

Cosmo is how I have set up Claude Code for analysis work. It is a set of written skills, a few workers, a shared library of charts and slides, and a folder of notes I call the brain. You ask for a report, a deck, a dashboard or an Excel file in plain words; it asks a few questions, builds from parts that already work, and keeps what it learned for next time.

Cosmo is only a name. Nothing here is cutting edge, and you could build the same thing yourself. These pages explain how I did it and why.

## What is different from Claude Code on its own

| | Claude Code on its own | Claude Code with Cosmo |
| --- | --- | --- |
| Who does the work | One chat does everything | A main chat hands jobs to workers |
| How a job starts | It builds straight away | It asks first, then builds from a plan you approved |
| How a page gets made | Written from scratch each time | Assembled from a shared library |
| What it remembers | Nothing between chats | A brain it reads first and adds to |

## What these pages cover

A plain list of links, one line each. No cards.

- **Main chat and workers.** Why the chat you talk to hands the heavy work to someone else, and what that saves.
- **The work loop.** How a loose request becomes a short plan before anything is built, and what is written down along the way.
- **Deliverables.** How reports, decks, dashboards and Excel files are put together, and how you check what they say.
- **The design library.** The shared shelf of charts, tables and slides.
- **The brain.** The notes it reads before answering, and how they grow out of your own work.
- **Sharing through GitHub.** How the brain and your projects are shared with a team, and the skill that does the syncing for you.

## Getting started

You need:

- Claude Code, signed in.
- The Cosmo folders in your workspace: the skills, the workers, the design library and the brain scripts.
- Python, for reports, dashboards and Excel files. Node.js, for decks and the design library.
- Chrome or Edge, so it can look at what it made.

Then:

1. Type `/cosmo-setup`. It asks who you are and what you do, keeps that in a file of your own, and sets up your brain: where it lives, its folders, its page layouts.
2. Ask for something small. "Can we look at paid claims by month?" is enough to see the whole loop.

Note: Cosmo is built for Claude Code. It does not plug into Cursor easily today; that may come later.

## The skills

A skill is a written guide the assistant follows for one kind of job. You don't call them by name; you ask in plain words and the right one opens.

A plain two-column table (skill in code style, what it is for), with a small group label row before each group.

The work loop
- `work`: the interview, the plan and the hand-off for any piece of work.
- `workflow`: the saved steps that run a finished project again.

Deliverables
- `reports`: a one-file report whose figures come from the data.
- `presentation`: a slide deck built from work that already exists.
- `dashboard`: a standing view with tabs and filters on live data.
- `commentary`: the written commentary on any of them: what each piece is for, where it came from, and rewriting it for a new version.
- `excel-work`: make a workbook in the house style, or map what an existing one does.
- `dev-mode`: labels and source marks on every piece of a page.
- `offline-html`: pack a page into one file that opens with no internet.

The design library
- `design-library-maintenance`: add, change or retire what is on the shelf.

The brain
- `cosmo-setup`: one interview that sets you and your brain up.
- `brain-cite`: make the reading list for a piece of work.
- `brain-file`: file what a session learned onto pages.
- `brain-ingest`: pull lasting facts out of documents you drop in.
- `brain-promote`: move a page to the team brain.

## Key files

| File | What it does |
| --- | --- |
| `CLAUDE.md` | The workspace rules every chat and every worker reads |
| `.claude/skills/` | One folder per skill |
| `.claude/agents/` | One file per worker |
| `design-library/` | The shared shelf of visuals |
| `brain/` | The scripts behind the brain |

No visuals on this page beyond the tables. Remove the hero graphic, the page cards and the play-the-steps strip from the first build.
