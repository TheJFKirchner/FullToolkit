# Starter files

The files `cosmo-setup` writes. Fill the parts in `<>` from the interview; keep the rest as it is.

## CLAUDE.local.md

Beside `.claude`. The user's own file: never shared, never committed.

```markdown
# About me

- Name: <name>
- Role: <title>. <What they are responsible for, in a sentence.>
- Works with: <the lines of business, products, groups and data they handle>

## What I produce

- <Report or deliverable>: <how often>, for <whom>.

## Wikis

- Personal wiki: `<path>`
- Team wiki: `<path>`
- Wiki templates: `<path>`
```

- No team wiki: no `Team wiki:` line.
- Paths as the user gave them. A path inside the workspace may be relative to it.

## folders.md

One per wiki, at its top level.

```markdown
---
description: The folders of this wiki and what belongs in each.
---

# Folders

- `data/`: one hub page per kind of information (`claims-hub`), listing the tables that hold it. One subfolder per database, named in plain words for what it covers; in it, the database's own page and one page per table.
- `metrics/`: one page per metric: how it is calculated and what goes wrong.
- `projects/`: one page per project: its goals, who it is for, its deadlines, its outputs and what changed along the way.
- `concepts/`: anything general that fits no other folder: how the business works, a recurring cycle, a term.
```

- `data/`, `metrics/`, `projects/` and `concepts/` are in every wiki, worded as above. A first setup has only these. One the user asked for: its line from `brain.md`, "Example folders".
- One line per folder: its name, then what belongs in it. Lower-case names, hyphens.
- A line may allow subfolders ("one subfolder per <thing>"). Without that, a folder has none.
- Two levels at most.

## tags.md

```markdown
---
description: Tags allowed on <team | personal> pages.
---

# <Team | Personal> tags

- #claims: paid and incurred claims, any source
- #stop-loss: stop-loss contracts and reimbursements
- #pharmacy: pharmacy claims and fills
```

- A tag names a subject. It ties together the pages about that subject, whatever kind of page they are.
- Draw them from the interview: the kinds of information (one per hub), lines of business, clients, recurring cycles.
- Never a tag for a kind of statement (definition, trap, formula, hunch): those are sections of a page.
- With a team wiki, the personal description adds: "Personal pages may also use every tag in the team wiki's tags.md."

## rules.md

Personal:

```markdown
---
description: Writing rules for personal pages.
---

# Personal page rules

- This wiki is about the work: data, methods, clients, decisions. Nothing about Claude Code, skills, sub-agents or the toolkit itself is ever filed here.
- Personal pages hold what I know that the team pages do not say yet.
- Every page starts with a header: `description` (one line), `template` (the template it came from), `tags` (one to five from `tags.md`, as `tags: [claims, pharmacy]`).
- A new page starts from a template and goes in the folder `folders.md` says fits it.
- A twin page (header field `twin_of: <name>`, same name as the team page) holds only additions to its team page. Never repeat the team page. It starts with the line `Team page: [[name]]. This page holds only my additions to it; read the team page first.` under the title, then the team page's headings in the same order, then `## Conflicts`.
- Write in the style the section already uses: prose stays prose, a table gets a row, a list gets an item.
- End every statement with where it came from: `(src: <file or document name>)`.
- Tags: anything in this wiki's `tags.md` or the team wiki's.
- Mark a guess `#hunch` and something to check `#verify`, at the end of the statement. These two are marks, not tags: they are never in `tags.md`, and they keep a line from being promoted by accident.
- Links are `[[page-name]]`, to pages that exist. Never to a session document or anything in `raw/`; cite it in `(src: ...)`.
- Contradictions go under the page's `## Conflicts` section with both versions and their sources. A page with no such section: leave the fact unfiled.
- Data pages:
  - A database's folder under `data/` is named in plain words for what it covers. Its page has the same name and records the database's real name.
  - A table's page sits in its database's folder and is named exactly as the system writes the table's name, capitals and underscores kept (`CLM_HDR.md`). It is linked from that database's page and from its hub.
  - A hub (`data/<subject>-hub`) lists every table that holds one kind of information and says which to use when. Make one when a second source for the same kind of information appears.
  - A fact about one table goes on that table's page, never on the hub.
  - What one row of a table is, its keys and its traps are stated only on the table's own page. A database page and a hub say what each table is for, nothing more.
- A project page is written once, when the project starts: its goals, who, audience and deadlines. After that only a project update changes it: what changed in method or content and why, and a new output when there is one. Never a session log, a folder path or a list of files.
- Keep each page under 150 lines.
- Dates are written YYYY-MM-DD.
```

- No team wiki: leave out the twin line and "or the team wiki's".

Team:

```markdown
---
description: Writing rules for team pages.
---

# Team page rules

- This wiki is about the work: data, methods, clients, decisions. Nothing about Claude Code, skills, sub-agents or the toolkit itself is ever filed here.
- Team pages hold facts the whole team relies on. No personal opinions or hunches.
- Every page starts with a header: `description` (one line), `template` (the template it came from), `tags` (one to five from `tags.md`, as `tags: [claims, pharmacy]`).
- A new page starts from a template and goes in the folder `folders.md` says fits it.
- Write in the style the section already uses: prose stays prose, a table gets a row, a list gets an item.
- Cite where each fact came from with `(src: <record or document>)`.
- Use only tags listed in this wiki's `tags.md`.
- Links are `[[page-name]]`, to team pages only.
- Contradictions go under a `## Conflicts` heading with both versions and their sources. Never overwrite.
- Data pages: the same lines as the personal rules, written out in full.
- Keep each page under 150 lines.
- Dates are written YYYY-MM-DD.
```

## Templates

`<templates folder>/<name>.md`. Six are always made: `project`, `database`, `table`, `hub`, `metric`, `concept`. Others come from the interview.

- Under each heading, one line saying what goes there. The filer removes it when it makes a page.
- Every template has `## How it fits` (links to related pages go there) and ends with `## Conflicts`. `project` has no `## Conflicts`.
- Headings are fixed once pages use them: get them right in the interview.

The header of every template:

```markdown
---
description: One-line summary of the <kind of page>.
template: <name>
tags: []
---

# <name>-name
```

`database`:

```markdown
## Overview

What the database covers, in plain words, and who uses it.

## Real name

Its name as the system writes it, and where it lives (server, schema).

## Tables

One line per table people use: a link to its page and what it is for. Never what one row is, or its keys.

## Loading

Where its data comes from and how often it is refreshed.

## Traps

Mistakes people make with this database as a whole.

## How it fits

The hubs its tables belong to, and the other databases it is used with.

## Conflicts
```

`table`:

```markdown
## Overview

What the table holds and what it is used for.

## Grain and keys

One row per what; primary and join keys.

## Traps

Mistakes people make querying it.

## Reference

Load schedule, history kept and other exact details. Column definitions live in the table's data dictionary file, never on this page.

## How it fits

Its database, its hub, the tables it joins to and the reports that use it.

## Conflicts
```

`hub`:

```markdown
## Overview

The kind of information this hub covers.

## Sources

A table, one row per table that holds it: the table (a link), its database, the period it covers, what it is used for.

## Which to use

Which source to pick for which need, and why.

## Differences

Where the sources disagree or are not comparable.

## How it fits

The metrics built on these sources, and related hubs.

## Conflicts
```

`metric`:

```markdown
## Overview

What the metric measures and who uses it.

## Definition

The exact agreed definition.

## Calculation

The formula, step by step, and the tables it comes from.

## Pitfalls

What goes wrong computing or reading it.

## Decisions

Agreed decisions about the metric, with dates.

## How it fits

The hub and tables it draws on, and related metrics.

## Conflicts
```

`concept`:

```markdown
## Overview

What it is, in a few plain lines.

## What is known

The facts about it, each with its source.

## How it fits

The pages it bears on.

## Conflicts
```

- A general fact that fits no other kind of page goes on a `concept` page in `concepts/`, named for its subject (`renewal-cycle`).

A template from the interview: the same shape. Its own headings, then `## How it fits`, then `## Conflicts`.

`project` is always this:

```markdown
---
description: One-line summary of the project.
template: project
tags: []
---

# project-name

## Goals

What the project is for and what it must answer, in a few lines.

## Who

Who is doing the work, and who asked for it.

## Audience

Who reads what it produces, and what they decide from it.

## Deadlines

The dates that matter, YYYY-MM-DD, each with what is due.

## Outputs and deliverables

The key things the project produces: each one named, with what it is for. Added to by updates.

## Updates

Newest first: the date, then what changed in method or content, and why. Never which files changed or what was built that day.

## How it fits

Links to the wiki pages this project draws on most.
```

- A project page is separate from the project's folder and its plan: no folder path, no file names, no session log.
- An update reads like "added a yearly trend section", or "after executive feedback, removed the regional cut and changed the threshold to 15%".

## Set-up notes

`<personal wiki>/raw/<YYYY-MM-DD>-set-up-notes.md`: what the user said about their data and metrics, as plain sentences a stranger can read. One fact per sentence.

```markdown
# Set-up notes, <YYYY-MM-DD>

- The <plain name> database is called <real name> and holds <what>.
- The <table> table in <plain name> has one row per <what> and is used for <what>.
- <Kind of information> comes from <table> and <table>; <which is used when>.
- <Metric> is calculated as <how>; the usual mistake is <what>.
```

- Only what the user said. Nothing guessed.
- `brain-ingest` turns it into pages.
