---
description: Writing rules for personal pages.
---

# Personal page rules

- Personal pages hold what I know that the team pages do not say yet.
- A twin page (frontmatter `twin_of`, same name as the team page) holds only additions to its team page. Never repeat the team page. It starts with the line `Team page: [[name]]` under the title, then the team page's headings in the same order, then `## Conflicts`.
- Write in the style the section already uses: prose stays prose, a table gets a row, a list gets an item.
- End every statement with where it came from: `(src: <file or document name>)`.
- Tags: anything in this wiki's `tags.md` or the team wiki's `tags.md`.
- Mark guesses with #hunch and things to check with #verify, so they are never promoted by accident.
- Links may point to personal or team pages that exist. A plain `[[name]]` means the team page when both wikis have a page of that name.
- Never link to a session document or anything else in `raw/`. Cite it by name in `(src: ...)` instead.
- Contradictions go under the page's `## Conflicts` section with both versions and their sources. A page with no such section: leave the fact unfiled.
- A project page (one per project, from the team `project` template) lists recent sessions by date and outcome; it never repeats results kept in the project's `findings.md`.
- Keep each page under 150 lines.
