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

- `data/`: one hub page per kind of information (`claims-hub`), listing the tables that hold it. One subfolder per database, named in plain words for what it covers; in it, the database's own page, one page per table or group of versioned tables, each one's data dictionary, and a `queries/` folder of saved queries.
- `metrics/`: one page per metric: how it is calculated and what goes wrong.
- `methodologies/`: one page per methodology or reporting basis (statutory, GAAP, paid, incurred): who owns it, the rules that define it, how it differs from the others. A rule for one metric only goes on that metric's page.
- `projects/`: one page per project: its goals, who it is for, its deadlines, its outputs and what changed along the way.
- `concepts/`: anything general that fits no other folder: how the business works, a recurring cycle, a term.
```

- `data/`, `metrics/`, `methodologies/`, `projects/` and `concepts/` are in every wiki, worded as above. A first setup has only these. One the user asked for: its line from `brain.md`, "Example folders".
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

Copy the sample wiki's, never from memory:

- Personal: `test-wiki/personal/rules.md`. No team wiki: take out the twin line, "that the team pages do not say yet" and "or the team wiki's".
- Team: `test-wiki/team/rules.md`, unchanged.

## Templates

Copy all nine files in `test-wiki/team/templates/` to the templates folder, unchanged, with a copy command: `project`, `database`, `table`, `table-group`, `dictionary`, `hub`, `metric`, `methodology`, `concept`. The skills need each one by that name.

- A template is there already: leave it. It lacks a heading the sample's has: show the difference and ask.
- Headings are fixed once pages use them.
- A general fact that fits no other kind of page goes on a `concept` page in `concepts/`, named for its subject (`renewal-cycle`).

The user works in Databricks: also copy `test-wiki/team/concepts/databricks-rules.md` to the new wiki's `concepts/`. A wiki that has one: leave it. Its parts in `<>` are filled in later, when a data pipeline is built.

One the user asks for beyond the nine:

```markdown
---
description: One-line summary of the <kind of page>.
template: <name>
tags: []
---

# <name>-name
```

- Then its own headings, then `## How it fits` (links to related pages go there), then `## Conflicts`.
- Under each heading, one line saying what goes there. The filer removes it when it makes a page.

## Set-up notes

`<personal wiki>/raw/<YYYY-MM-DD>-set-up-notes.md`: what the user said about their data and metrics, as plain sentences a stranger can read. One fact per sentence.

```markdown
# Set-up notes, <YYYY-MM-DD>

- The <plain name> database is called <real name> and holds <what>.
- The <table> table in <plain name> has one row per <what> and is used for <what>.
- <Kind of information> comes from <table> and <table>; <which is used when>.
- <Metric> is calculated as <how>; the usual mistake is <what>.
- <Methodology> is owned by <team>; what defines it is <what>; it differs from <other> in <what>.
```

- Only what the user said. Nothing guessed.
- `brain-ingest` turns it into pages.
