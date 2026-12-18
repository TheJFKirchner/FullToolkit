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
- Links are `[[page-name]]`, to pages that exist. Never to anything in `raw/`; cite it in `(src: ...)`. The one exception: a project page's Sessions list links each session document, `[[<YYYY-MM-DD>-<short-name>]]`.
- Contradictions go under the page's `## Conflicts` section with both versions and their sources. A page with no such section: leave the fact unfiled.
- A metric page is one metric, specific enough to give one number. Another filter, period or basis is a row under Versions, never a new page. A new one missing its formula, source, owner or default: its description starts `Draft: `.
- Data pages:
  - A database's folder under `data/` is named in plain words for what it covers. Its page has the same name and records the database's real name.
  - A table's page sits in its database's folder and is named exactly as the system writes the table's name, capitals and underscores kept (`CLM_HDR.md`). It is linked from that database's page and from its hub.
  - A hub (`data/<subject>-hub`) lists every table that holds one kind of information and says which to use when. Make one when a second source for the same kind of information appears.
  - A fact about one table goes on that table's page, never on the hub.
  - What one row of a table is, its keys and its traps are stated only on the table's own page. A database page and a hub say what each table is for, nothing more.
  - A table's column definitions live in its data dictionary file, `<table>-dictionary.md`, beside the table page. It is a plain column table, not a page, and is never edited by hand.
  - A dictionary is made when its table is onboarded (the `new-table` skill). Its `PHI` column marks the columns never to be used: `yes`, or blank. `phi_reviewed:` at its top is the day a person confirmed them. A table with no reviewed dictionary is not queried. The one exception: a query the user asks to run as it is, that query only.
  - Tables that are versions of one another share one page, from the `table-group` template, and one dictionary, `<group>-dictionary.md`. The page lists each table by its real name. No page per version.
  - A saved query is a `.sql` file in `data/<database>/queries/`, added only through the `new-query` skill. Its top lines say what it is for, what it reads, what one row is, its columns and what it takes. It is linked, `[[name]]`, from the page of its table, group or methodology, under Queries.
  - A database's page names its connection file under How to query.
- A project page is written once, when the project starts: its goals, who, audience and deadlines. After that only a project update changes it: what changed in method or content and why, and a new output when there is one. Never a folder path or a list of files. Its Sessions list is the only record of sessions: one line each, added at filing.
- Keep each page under 150 lines.
- Dates are written YYYY-MM-DD.
