---
description: Writing rules for team pages.
---

# Team page rules

- This wiki is about the work: data, methods, clients, decisions. Nothing about Claude Code, skills, sub-agents or the toolkit itself is ever filed here.
- Team pages hold facts the whole team relies on. No personal opinions or hunches.
- Every page starts with a header: `description` (one line), `template` (the template it came from), `tags` (one to five from `tags.md`, as `tags: [claims, pharmacy]`).
- A new page starts from a template in `templates/` and goes in the folder `folders.md` says fits it. Keep the template's headings and their order.
- Write in the style the section already uses: prose stays prose, a table gets a row, a list gets an item.
- Cite where each fact came from with `(src: <record or document>)`.
- Use only tags listed in this wiki's `tags.md`.
- Links are `[[page-name]]`, to team pages only.
- Contradictions go under a `## Conflicts` heading with both versions and their sources. Never overwrite.
- A metric page is one metric, specific enough to give one number. Another filter, period or basis is a row under Versions, never a new page. A new one missing its formula, source, owner or default: its description starts `Draft: `.
- Data pages:
  - A database's folder under `data/` is named in plain words for what it covers (`claims-warehouse`). Its page has the same name and records the database's real name.
  - A table's page sits in its database's folder and is named exactly as the system writes the table's name, capitals and underscores kept. It is linked from that database's page and from its hub.
  - A hub (`data/<subject>-hub`) lists every table that holds one kind of information and says which to use when. Make one when a second source for the same kind of information appears.
  - A fact about one table goes on that table's page, never on the hub.
  - What one row of a table is, its keys and its traps are stated only on the table's own page. A database page and a hub say what each table is for, nothing more.
  - A table's column definitions live in its data dictionary file, `<table>-dictionary.md`, beside the table page. It is a plain column table, not a page, and is never edited by hand.
  - A dictionary is made when its table is onboarded (the `new-table` skill). Its `PHI` column marks the columns never to be used: `yes`, or blank. `phi_reviewed:` at its top is the day a person confirmed them. A table with no reviewed dictionary is not queried. The one exception: a query the user asks to run as it is, that query only.
  - Tables that are versions of one another share one page, from the `table-group` template, and one dictionary, `<group>-dictionary.md`. The page lists each table by its real name. No page per version.
  - A saved query is a `.sql` file in `data/<database>/queries/`, added only through the `new-query` skill. Its top lines say what it is for, what it reads, what one row is, its columns and what it takes. It is linked, `[[name]]`, from the page of its table, group or methodology, under Queries.
  - A database's page names its connection file under How to query.
- Keep each page under 150 lines. Split a page by adding a new page from a template, not by growing one.
- Dates are written YYYY-MM-DD.
