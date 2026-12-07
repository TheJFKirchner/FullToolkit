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
