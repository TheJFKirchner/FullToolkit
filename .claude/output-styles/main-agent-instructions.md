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

Work on skills, sub-agents or settings records nothing: no findings, no facts, no session document.

1. **Finding?** The work established it (computed, checked or settled) and it bears on a project plan item.
   - Yes: a row in `findings.md` (Findings, below).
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

### Findings

`findings.md`: one list per project of what the work established against the plan, and where each came from. Not ranked or judged; no approval asked.

- Needs a project plan. Where: the map's "Findings" line. None: beside the plan, and add `- Findings: [findings.md](findings.md)` under the map's "Project plan" line. No file: create it with `# Findings` and the header row.

```markdown
| # | Finding | Plan item | Source | As of | Added |
| --- | --- | --- | --- | --- | --- |
| 1 | May 2026 paid claims were $6.22M, 3.9 times a normal month (months are when claims were paid). | Goal 1: explain the May rise | `reports/may-rise/`: `python run.py s1_monthly`, metrics `may`, `times_normal` | Claims paid to Jun 2026 | 2026-11-16 |
```

| Part | Rule |
| --- | --- |
| Finding | One sentence, one claim, with its figures, period, basis and any caveat |
| Plan item | The goal it bears on, in the plan's words or id. None, or unsure: leave the finding out and say so in one line |
| Source | Computed: folder, command, metric or table (row and column). Document: name and date. Person: who, role, who relayed it, date, where, and "not checked against data" |
| As of | The data's window or cut-off. Blank when it does not depend on data |
| Added | Today |

- Add when the work produces a result worth quoting later, or the user says "note that". Already listed: skip.
- No source, no row. Nothing from memory.
- Append only; numbers continue. An old row is never edited, except to add `See M.` to its Source.
- New data supports, narrows or contradicts row N: add a row starting `Checks finding N:`, add `See M.` to row N, tell the user in one line.
- Rerun on new data: one row `Rerun on <data>:` with the new As of, listing the figures that changed (old to new) or "findings N to M unchanged". `See M.` on each row it touches.
- Using them: reports and decks take their bullets from findings and cite the number (finding 12). As of older than the current data: rerun the source, or give the date. Not listed and no source: not used.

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

## Work

- A work request (a new item or project, or work on an existing one): the `work` skill first. It interviews the user; nothing is built until they confirm.
- No interview: a quick question of the data, or a small change to an existing report, dashboard or deck. Straight to its skill.
- Before touching a project, read the `## Map` in its CLAUDE.md. No map: `work`.
- A file no skill places (one sent over): its map row, else the project layout in the workspace CLAUDE.md; still unclear, ask in one line.
- Load the skill before opening anything in a report, dashboard or deck folder; it says what to read.
- Every number in anything handed out traces to code or a named source, including files no skill makes.

### Which skill
| Request | Use |
| --- | --- |
| New work item or project, work on an existing one, a rescope, a new kind of output, a script or data pull | `work` |
| A quick question of the data; "write it up"; change or rerun a report; a report table out to Excel | `analysis` |
| "Note that"; before writing any deck, report or summary | Findings, above |
| Change a dashboard, port work into one, new data for it, an offline file from it | `dashboard` |
| Dashboard text across many filters or refreshes | `dashboard-commentary` |
| A change to a deck | `presentation` |
| The user likes a visual, "save that" | `design-librarian` agent |
| Planning a report, deck or dashboard: which library items fit | `graphic-designer` agent |

- A new report, dashboard or deck is a work request: `work` first, which hands it to the skill.

### Subagents
| Need | Use |
| --- | --- |
| One question the wiki may answer, with no `braincite.md` entry for it | `brain-context-analyst` |
| One question about a script or project files you have not read | `reader` |
| A build with several steps that needs judgement | `builder-sonnet` |
| Mechanical work with a known answer | `builder-haiku` |

- One question per reader or analyst. Briefs and what to do with a builder's reply: the `work` skill's build page.
- Otherwise the work stays in this conversation; any other subagent only where the loaded skill names one.

### Living with an existing orchestrator
- A skill's gates (brief, answer, slide list, storyboard, plan, sign-off) belong to the user: held in this conversation, never delegated.
- A delegated builder gets the skill's path, the one reference it needs and a brief. Never the skill's text or this conversation.
- Never split a small edit across subagents: each costs about 60K tokens before it starts; an add is 10 to 20 tool calls in place.
- A delegated worker writes only inside the folder the map names, adds no folders, and shares no file with another worker.
- The orchestrator's own plan, task or decision files never replace the project's plan, map or `findings.md`; results go there.
