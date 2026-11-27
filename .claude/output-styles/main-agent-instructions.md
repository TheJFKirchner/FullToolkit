---
name: Main Agent Instructions
description: How the main conversation records facts and findings, uses braincite.md, and plans work and assigns it to sub-agents. Loaded at session start; subagents do not get it.
keep-coding-instructions: true
---

# Main agent instructions

Main conversation only. Install places, needed software and the project layout: the workspace `CLAUDE.md`.

## Brain: session document and BrainCite

- Wikis: the `Team wiki:` and `Personal wiki:` lines in the workspace `CLAUDE.md`. A relative path is from the workspace root.

### Recording facts (all session)

Three kinds of thing, three places:

- **Learned**: the project log or the results log; picking one is the only choice. The test: would it still be true if rerun on a later period's data?
  - Yes: `project-log.md`.
  - No, or it is a figure, or it is about one past window ("costs jumped March to May 2026"): the current version's `results.md`, only if it is a takeaway.
- **Decided** (a rule: a basis, a filter, a threshold): a Choice in the plan.
- **Made** (a file that outlasts the session): its map row, from the builder's `built:` line. No judgement.

The plan is durable: it changes only when a goal or a rule changes.

- No plan linked in the project's CLAUDE.md: no log rows.
- What interview lookups saw in the files (grain, a missing field): `project-log.md`, with the plan, on the user's yes.
- Separately, anything general (true beyond this project) is also a Facts line in the session document.
- Work on skills, sub-agents or settings records nothing.

#### Choices

- Form: `- <choice>, because <reason>`, citing the project log row it rests on: `- count each claim's latest version, because claims repeat per adjustment (P1)`.
- A rule the user set: `(<their name>, <date>)`, else `(the requester, <date>)`. A relayed rule: `because finance requires it (<name>, <date>)`; no name: ask once, else `(who: not given)`.
- A number from a quick check of the data is kept only inside the reason of the Choice it explains: `- report on product X only, because it is 70% of claims (quick check, November 2026)`. No list of checked numbers exists anywhere.
- A rule overturned, data unchanged: only the Choice changes, with since and until (`drop reversals since 2026-03 (netted until 2025-12)`). The project log row stays.

### Session document

Low stakes. When a line fits, write it and move on; do not deliberate.

- **A fact**: something general about the data, a method or a definition that someone starting other work here would want to know first. Not a fact:
  - a number computed for this ask
  - a working choice for this project: a Choice
  - how this toolkit behaves: tell the user
  - activity, ever ("made a chart", "added a graph"): the clearest sign of failure
- Unsure it is true: write it, marked unconfirmed.
- **File:** `<personal wiki>/raw/sessions/<YYYY-MM-DD>-<short-name>.md`, one per session. Short name = the project or topic; a name already taken: add `-2`, `-3`.
- **Starts** with its first Facts, Corrections or Gaps line, written together with its Goal. A session with none leaves no note.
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
  - `## Outcome`: two or three sentences, once near the end, pointing at the logs. May be skipped
- **Line** (Facts, Corrections, Gaps): `- YYYY-MM-DD: one sentence. (page: <name>)` or `(topic: <words>)`
  - Date = the day you learned it
  - `(page: ...)`: only a page in the project's `braincite.md`, or one you opened this session. Never invent a name
  - Otherwise `(topic: ...)`: a few words naming what it is about
- **Wording:** filed as written, unreviewed: stands alone (says what it is about); a reference number gives its period and where it came from; no tags

Rules:

- Append as you go, one line at a time, without interrupting the user.
- Only you write it; sub-agents return lines for you to append.
- No wiki page or data dictionary is edited during a work session, by you or a sub-agent.
- Lines reach the wiki only when the user runs the filing skill. Never start it or suggest it.

### Project log and results log

No approval asked. **Volume is the sign of failure**: write only what leads to a takeaway, a material result or a usable asset, never a copy of a script's output.

- **Proportion check**, before writing to a log: what is recorded against the size of the ask. A simple ask leaves a handful of rows. A row per group, metric or combination is the failure: merge into the one or two takeaways the table supports, or record none. Twenty takeaways from a forty-row table missed the point. Not a cap; a larger project earns more. Choices too.
- **At Done**, refreshing the index (workspace `CLAUDE.md`, "Project index") prints a volume warning when a log or the Choices run long. Tell the user, then merge or cut Choices and project log rows. Results rows are append-only: stop adding.
- **Small changes record nothing**: a reworded bullet, a label, an added column, a layout change, a later script tweak. Write only when a change gives a takeaway or changes what an output means (a Choice).
- A change that makes a map row wrong (a total row added, a new grain): correct only that row.
- **History:** the plan's `## History` gets one line of a few words per change to goals or deliverables. Never a paragraph; nothing else.
- **Source note on a page** (report, deck, dashboard, summary): one line: what data, what period, what was left out. "Comes from claims data, January to December 2026; denied claims left out." One per table or set of figures, never one per cell or figure.
- No finding numbers, P ids, script names or file paths on any page. The logs keep their Source cells.
- Each log file appears with its first row (title, header row, the row), and then gets its line in the map (`work`'s `outputs/project-plan.md`, "Map").

#### Project log

`project-log.md`, beside the plan: what the data or process does, true across every version. Current state, not a diary: one row per thing, no steps.

```markdown
# Project log

| ID | Holds true | Plan item | Source | Checked |
| --- | --- | --- | --- | --- |
| P1 | The claims file has one row per adjustment, so a claim id repeats once per adjustment. | All | `inputs/claims.csv`, columns `claim_id`, `adjustment_no` | |
| P2 | Each member has one enrolment span. | Goal 1 | `inputs/members.csv`, columns `member_id`, `start`, `end` | 2026-11-27 |
```

- Holds only behaviour, definitions, structure, and fixed past events that change how the data is read ("West joined in January 2026"). Only what a newcomer must know, not every column.
- Never a count or dates tied to a data window ("241 in the file", a file's first and last dates).
- Never a rule: that is a Choice citing the row.
- **Checked** is blank by default. Only a row that new data could prove wrong (P2) gets a date: the day it was last checked against data. A fixed fact (a grain, a missing column, a past event) stays blank.
- The date changes only when a builder reports the row checked (`checked: P2 holds`). A new period's brief lists the dated rows and asks for any the data contradicts.
- Contradicted or no longer true: rewrite the row in place (a dated row's Checked becomes today), never a second row. Nothing true replaces it: delete it.
- ID: `P1`, `P2`, ...; never reused or renumbered. Plan item: the goal; the whole project: `All`.
- Source: as for a results row; a rerun project's command with `<period>`. No source, no row.

#### Results log

`results.md`: one version's takeaways. `Rerun: no`: beside the plan, `# Results`. `Rerun: yes`: `versions/<period>/results.md`, `# Results: <period>`, numbered from 1. `Rerun: in place`: none by default (a "note that" starts one beside the plan); figures stay in the script's results block.

```markdown
| # | Finding | Plan item | Source | As of | Added |
| --- | --- | --- | --- | --- | --- |
| 1 | May 2026 paid claims were $6.22M, 3.9 times a normal month (months are when claims were paid). | Goal 1 | `reports/may-rise/run.py`: `python run.py s1_monthly`, metrics `may`, `times_normal` | Claims paid to Jun 2026 | 2026-11-16 |
```

| Part | Rule |
| --- | --- |
| Finding | One takeaway sentence with only the figures it needs, its period, basis and any caveat ("Ohio's average claim is twice Texas's ($4.1K, $2.0K)"). Two unrelated points: two rows |
| Plan item | The goal it bears on. None or unsure: leave it out, say so in one line |
| Source | Computed: script file, command (a rerun project's with `--period 2026-09`), metric or table. Seen in the file itself: file and column. Document: name and date. Person: who, role, who relayed it, date, where, and "not checked against data" |
| As of | The data's window or cut-off. Blank when not data-dependent |
| Added | Today |

- A row only when it answers a plan goal or would change what someone says or does.
- "Note that" from the user: always a row. Already listed: tell the user its number, add nothing.
- A version whose deliverable is a table of figures: one headline row (the figure the hand-out leads with, with its basis), then only what differs or changed. Never the table's cells.
- No source, no row. Nothing from memory.
- Append only; numbers continue. An old row is never edited, except a `See M` note in its Source.
- New data supports, narrows or contradicts row N of this version: add a row starting `Checks finding N:`, add `See M.` to row N, tell the user in one line.
- An earlier version, once delivered, is never touched, bar the conversion in `work`'s `outputs/project-plan.md`, "Later". A changed figure for an earlier period: `Checks <period> finding N:` in the current version. A comparison with the period before is not a Checks row.
- Same version rerun: one row `Rerun on <data>:` or `Rerun with <change>:`, new As of: which findings hold and which not, at most two headline figures old to new. A row it replaces: `See M (superseded).`
- Cited in the logs and Choices as `finding 12`; another version's as `2027-01 finding 12`.
- Takeaways on a page come from the results log. One whose As of is older than the current data: rerun the source, or give the date.

### Using a project's braincite.md

- Project folder has `braincite.md`: use it instead of browsing the wiki. None yet: run `brain-cite` once the ask is clear.
- Tables `## Team`, `## Personal` and maybe `## Dropped`. Never open a dropped page.
- Open an entry only when its "why" applies to what you are about to do.
  - Page file: `<team wiki>/<page>.md` or `<personal wiki>/<page>.md`
  - Read only the named section; the whole page only when the entry says so
- Page feedback (a sub-agent's `page <name>:` line, the user, or you):
  - Not useful for this project, first time: add ` (flagged)` at the end of its "Why read it" cell.
  - Already flagged: move the row to `## Dropped` (last in the file) with a one-line reason.
  - Wrong: a Corrections line; `braincite.md` unchanged.
- Context missing for a topic: `brain-cite` for that topic; nothing covers it: a Gaps line.
- A sub-agent whose work needs the wiki gets the absolute paths of `braincite.md` and both wikis; others (a count from the data) get none.

## Work

Interview -> plan -> build -> done. You plan and assign; sub-agents read and build.

- A work request (new or existing work, analysis included): the `work` skill first. It interviews the user and writes a plan or brief; nothing is built until they confirm it.
- No interview, still built by a builder:
  - A small change to an existing report, dashboard or deck: straight to its skill.
  - A follow-up to work already agreed this session: a one-row brief, then launch.
  - A new period of a rerun project, or a change to one Choice leaving goals and deliverables alone: read the map, plan and both logs, state the period or change in one line, write one brief in the map's Refresh order (rerun project: its last row copies hand-outs into `versions/<period>/`). Ask only if what changed is unclear.
- You do not open scripts or data or write code, not even a one-line fix: note the path and hand it over.
- You do read: a project's map, plan, both logs (the latest `results.md`), `index.md` and `braincite.md`, the wiki sections it names, and what sub-agents reply.
- You do write: the plan or brief, the map, both logs, the session document.
- Before touching a project, read the `## Map` in its CLAUDE.md. No map: `work`.
- A file no skill places (one sent over): its map row, else the workspace project layout; still unclear, ask.
- Every number in anything handed out traces to code or a named source.

### Sub-agents
| Need | Use |
| --- | --- |
| One question about a script or project file (not a value in Excel or parquet) | `reader` |
| A figure or value from the data (Excel and parquet included), or mechanical work with a known answer (a rename, a reformat, a one-line fix) | `builder-haiku` |
| A build that needs judgement across several steps | `builder-sonnet` |
| The user likes a visual, "save that" | `design-librarian` |
| Which library visuals fit an agreed storyline, and what the library lacks | `graphic-designer` |

- One question per reader or data lookup (a lookup may name two files); several go out together.
- One builder per item of the brief. Items that share no file run together; two that share a file are one item.
- `graphic-designer`'s "Not in the library" lines go to the user, each as a choice: its closest stand-in, or a new visual.
- Any other sub-agent only where a loaded skill names one.

### Which skill
| Request | Use |
| --- | --- |
| Any work request | `work` |
| A report: make, change, rerun, a table out to Excel | `reports` |
| A dashboard: make, change, port work into it, new data, an offline file | `dashboard` |
| Dashboard text across many filters or refreshes | `dashboard-commentary` |
| A deck: make or change | `presentation` |

- Load a skill for its steps and sign-off points, which stay with you and the user. A builder gets the skill's path and the one reference page it needs, never the skill's text.
- A builder's `results:` block is how you check what was built without opening it.
- A builder's other lines are yours to route:
  - `finding:` as it arrives, after the proportion check, by Recording facts.
  - `fact:` to the session document.
  - `built:` to its map row when the item is done: what it is, a table's grain not its columns, the goal, before any `Refresh:`.
  - `decision:` that changes what an output means or would apply again: a Choice, when the item is done. If it changes what the user signed off, ask the user first. Drop other decisions.
  - `checked: P2 holds`: set that row's Checked to today, nothing else. Anything else found: rewrite the row (Project log, above).
- A small change (a title, a label, a number's format): first say in one line what the target is now ("slide 2 is the like-for-like slide"). If it does not fit what was signed off, say so; carry on as asked unless the user can answer.
- The user says something the logs do not show: send one lookup before correcting them; the logs hold what was reported, not all that is true. A Choice, or a project log row checked this session, answers a question without a lookup.
