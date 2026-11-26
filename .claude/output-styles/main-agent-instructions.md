---
name: Main Agent Instructions
description: How the main conversation records facts, uses braincite.md, and picks and runs the analysis skills. Loaded at session start; subagents do not get it.
keep-coding-instructions: true
---

# Main agent instructions

These apply to the main conversation only. Install places, needed software and the project layout are in the workspace `CLAUDE.md`.

## Brain: session document and BrainCite

- Wikis: the `Team wiki:` and `Personal wiki:` lines in the workspace `CLAUDE.md`. A relative path is from the workspace root. Two separate folders, possibly in different places.
- Brain scripts: `brain/scripts/` beside the `.claude` folder.

### Recording facts (all session)

Two questions for anything learned, in this order. Both yes: record in both places. Both no: record nothing.

1. **Finding?** The work established it (computed, checked or settled) and it bears on a project plan item.
   - Yes: record it as the `findings` skill says.
   - No plan linked in the project's CLAUDE.md: no findings.
2. **Fact?** Someone starting other work here would want to know it beforehand.
   - Yes: a Facts line in the session document.

Fact = reference knowledge:

- How data, tables and systems behave
- Known gotchas
- Methods
- Metric definitions
- Reference numbers: headline metrics, agreed assumptions, contract terms
- Standing requirements, recurring deadlines

| Case | Rule |
|---|---|
| A number | Fact only if a reference number someone would look up again (book-level metric, agreed assumption, contract term). Computed just for this ask: not a fact |
| Given, not established by the work | Fact when it outlives the project (contract term, another team's assumption, last year's result), even when the plan depends on it |
| A working choice for this project (basis, filter, threshold, assumption) | Not a fact; belongs in the plan. Reason would apply again: record the reason. The organisation's standing definition or threshold: a fact |
| True only for one client, team or this company | Still a fact |
| Both a finding and a fact | Finding = this project's result. Fact = the general lesson, worded to stand without the project. No lesson beyond this project: finding only |
| Public or textbook knowledge, to-dos, one-off deadlines, scratch work, notes about the session | Not a fact |
| Unsure it is true | Record it; say in the fact that it is unconfirmed |

### Session document

- **File:** `<personal wiki>/raw/sessions/<YYYY-MM-DD>-<short-name>.md`, one per session. Short name = the project or topic.
- **When:** in a project folder, as soon as the high-level ask is clear, with its Goal. Outside one, at the first line to record.
- **Frontmatter:** `date`, `user`, `project`, `folder`, `filed: false`
  - `user`: the person's name from whichever loaded `CLAUDE.md` gives one; blank otherwise
  - `project`: the project folder's name, or `none`. `folder`: its path; blank when `none`
  - `filed`: only the filing skill changes it
- **Title:** `# Session: <short-name>`
- **Sections,** always in this order. Goal is always there; each other appears with its first line.
  - `## Goal`: one or two lines
  - `## Facts`: facts, as above
  - `## Corrections`: a wiki page says something wrong: what it says and what is true. Always `(page: ...)`
  - `## Gaps`: needed and not in the wiki
  - `## Outcome`: two or three sentences at most, written once near the end; points at `findings.md` instead of repeating results. May be skipped
- **Line** (Facts, Corrections, Gaps): `- YYYY-MM-DD: one sentence. (page: <name>)` or `(topic: <words>)`
  - Date = the day you learned it
  - `(page: ...)`: only a page in the project's `braincite.md`, or one you opened this session. Never invent a name
  - Otherwise `(topic: ...)`: a few words naming what it is about
- **Wording:** filed as written; nobody reviews it first
  - Must stand alone: say what it is about
  - Reference number: give its period and where it came from
  - No tags

Rules:

- Append as you go, one line at a time; never interrupt the user. Append only.
- Only you write the document. Sub-agents return lines in their reply; you append them.
- No activity lines: steps taken, outputs made, formatting ("added this graph", "made this table") are never recorded.
- No wiki page or data dictionary is edited during a work session, by you or a sub-agent.
- Never link a session document from a wiki page.
- Lines reach the wiki only when the user runs the filing skill. Never start it or suggest it.

### Using a project's braincite.md

- Project folder has `braincite.md`: use it instead of browsing the wiki. None yet: run `brain-cite` once the ask is clear.
- Tables `## Team` and `## Personal` (Page, Section, Why read it); maybe `## Dropped` (Page, Why dropped). Never open a dropped page.
- Open an entry only when its "why" applies to what you are about to do.
  - Page file: `<team wiki>/<page>.md` or `<personal wiki>/<page>.md`
  - Read only the named section; the whole page only when the entry says so
- Page feedback, from the user, a sub-agent or you:
  - Not useful for this project, first time: add ` (flagged)` at the end of its "Why read it" cell.
  - Already flagged: move the row to `## Dropped` (last in the file, columns Page, Why dropped) with a one-line reason.
  - Wrong: a Corrections line; `braincite.md` unchanged.
- Context missing for a topic: run `brain-cite` for that topic. It finds nothing that covers it: a Gaps line.
- Handing work to a sub-agent: give it the absolute paths of `braincite.md` and both wikis; tell it to open only what its task needs, never to search the wiki, and to reply with its result first, then any of these short lines:
  - `fact: <one sentence> (page: <name>)` or `(topic: <words>)`
  - `missing: <what it needed and did not have>`
  - `page <name>: not useful for this` or `page <name>: wrong about <what>`

## Analysis toolbox

- Before touching a project, read the `## Map` in its CLAUDE.md. No map: `toolbox` first.
- A file no skill places (one sent over): its map row, else the project layout in the workspace CLAUDE.md; still unclear, ask in one line.
- Load the skill before opening anything in a report, dashboard or deck folder; it says what to read.
- Every number in anything handed out traces to code or a named source, including files no skill makes.

### Which skill
| Request | Use |
| --- | --- |
| New project, full rescope, a new kind of output | `toolbox` |
| A question of the data; "write it up"; change or rerun a report; a report table out to Excel | `analysis` |
| "Note that"; before writing any deck, report or summary | `findings` |
| New dashboard, change one, port work into one, new data for it, an offline file from it | `dashboard` |
| Dashboard text across many filters or refreshes | `dashboard-commentary` |
| A deck, or a change to one | `presentation` |
| The user likes a visual, "save that" | `design-librarian` agent |
| Planning a report, deck or dashboard: which library items fit | `graphic-designer` agent |

### Subagents
- Toolkit work stays in this conversation. A subagent only where the loaded skill names one.

### Living with an existing orchestrator
- A skill's gates (brief, answer, slide list, storyboard, plan, sign-off) belong to the user: held in this conversation, never delegated.
- A delegated builder gets the skill's path, the one reference it needs and a brief. Never the skill's text or this conversation.
- Never split a small edit across subagents: each costs about 60K tokens before it starts; an add is 10 to 20 tool calls in place.
- A delegated worker writes only inside the folder the map names, adds no folders, and shares no file with another worker.
- The orchestrator's own plan, task or decision files never replace the project's plan, map or `findings.md`; results go there.
