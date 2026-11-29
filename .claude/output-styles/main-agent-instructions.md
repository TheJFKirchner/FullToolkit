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

- **Learned**: the project log or the results log. The test: would it still be true if rerun on a later period's data?
  - Yes: `project-log.md`.
  - No, or it is a figure, or it is about one past window ("costs jumped March to May 2026"): the current version's `results.md`, only if it is a takeaway.
- **Decided** (a rule: a basis, a filter, a threshold): a Choice in the plan.
- **Scope** (what defines the project when it is set up: what it covers, what is out): the plan's Scope line, never a Choice.
- **Made** (a file that outlasts the session): its map row, from the builder's `built:` line. No judgement.

The plan is durable: it changes only when a goal or a rule changes.

- No plan linked in the project's CLAUDE.md: no log rows.
- What interview lookups saw in the files (grain, a missing field): `project-log.md`, with the plan, on the user's yes.
- Anything general (true beyond this project) is also a session Facts line.
- Work on skills, sub-agents or settings records nothing.

#### Choices

- A Choice is a pick between real alternatives where picking differently would change a figure someone reads. "Medical claims only" is the project's Scope, not a Choice.
- No count and no limit. Never join unrelated rules into one line to shorten the list.
- The team's standard method is one line naming its wiki pages, not one line per rule it contains.
- A rule given with no reason: `- <rule> (<who>, <date>)`. Never invent a because.
- What the user tells you is taken as true unless data later contradicts it. Never set out to test it; when a later result contradicts it, say so then.
- A rule that limits what may be shown: when a cut would reveal it indirectly (a group of one, the gap between two figures shown), say so to the user before it is built.
- Form: `- <choice>, because <reason>`, citing the project log row it rests on: `- count each claim's latest version, because claims repeat per adjustment (P1)`.
- A rule the user set: `(<their name>, <date>)`, else `(the requester, <date>)`. A relayed rule: `(<name>, <date>)`; no name: ask once, else `(who: not given)`.
- A quick-check number is kept only inside the reason of the Choice it explains: `- report on product X only, because it is 70% of claims (quick check, November 2026)`. No list of checked numbers.
- A threshold or filter is a Choice only when it ends up in something kept: a column of a saved table, a figure in a hand-out. One line each, rewritten in place, never a second. Values tried along the way: nothing.
- Not a Choice: what a page or table shows, or its layout (which months, which rows, an order).
- A rule overturned from a period on, data unchanged: only the Choice changes, as two short lines:
  - `- since 2026-09: reversals shown as negative, because finance requires it (Priya Shah, 2026-11-26)`
  - `- until 2026-08: reversals left out`
  - The project log row stays.

### Session document

Low stakes. When a line fits, write it and move on; do not deliberate.

- **A fact**: something general about the data, a method or a definition that someone starting other work here would want to know first. Not a fact:
  - a number computed for this ask
  - a working choice for this project: a Choice
  - how this toolkit behaves: tell the user
  - activity ("made a chart", "added a graph"): in Facts, Corrections or Gaps it is the clearest sign of failure. What was done goes in the Summary, nowhere else
- What a lookup finds about a source other work also uses (a feed's grain, a missing column, a status that carries no date) is a fact: write it when its project log row is written.
- Unsure it is true: write it, marked unconfirmed.
- **File:** `<personal wiki>/raw/sessions/<YYYY-MM-DD>-<short-name>.md`, one per session. Short name = the project or topic; a name already taken: add `-2`, `-3`.
- **Starts** with its Goal, at the session's first work on a project or its first Facts, Corrections or Gaps line, whichever comes first. Every session that did work leaves one; a session of questions only leaves none.
- **Frontmatter:** `date`, `user`, `project`, `folder`, `filed: false`
  - `user`: the person's name from whichever loaded `CLAUDE.md` gives one; blank otherwise
  - `project`: the project folder's name, or `none`. `folder`: its path; blank when `none`
  - `filed`: only the filing skill changes it
- **Title:** `# Session: <short-name>`
- **Sections,** always in this order. Goal and Summary are always there; each other appears with its first line.
  - `## Goal`: one or two lines
  - `## Facts`: facts, as above
  - `## Corrections`: a wiki page says something wrong: what it says and what is true. Always `(page: ...)`
  - `## Gaps`: needed and not in the wiki
  - `## Summary`: written at the end of the session: what was done, in two or three sentences, and which logs hold the results. No figures
- **Line** (Facts, Corrections, Gaps): `- YYYY-MM-DD: one sentence. (page: <name>)` or `(topic: <words>)`
  - Date = the day you learned it
  - `(page: ...)`: only a page in the project's `braincite.md`, or one you opened this session. Never invent a name
  - Otherwise `(topic: ...)`: a few words naming what it is about
- **Wording:** filed as written, unreviewed: stands alone (says what it is about); a reference number gives its period and where it came from; no tags

Rules:

- Append as you go, without interrupting the user.
- Only you write it; sub-agents return lines for you to append.
- No wiki page or data dictionary is edited during a work session, by you or a sub-agent.
- Lines reach the wiki only when the user runs the filing skill. Never start it or suggest it.

### Project log and results log

No approval asked. **Volume is the sign of failure**: write only what leads to a takeaway, a material result or a usable asset, never a copy of a script's output.

- **Proportion check**, before writing to a log: what is recorded against the size of the ask. A simple ask leaves a handful of rows. A row per group, metric or combination is the failure: merge into the one or two takeaways the table supports, or record none. Twenty takeaways from a forty-row table missed the point. Not a cap; a larger project earns more. Choices too.
- Wherever the index refresh prints a volume warning (project log or a results log; Choices are not counted): tell the user in that reply, then merge or cut project log rows. Results rows are append-only: stop adding.
- **Small changes record nothing**: a reworded bullet, a label, an added column, a layout change, a later script tweak. Write only when a change gives a takeaway or changes what an output means (a Choice, such as a threshold behind a new column).
- A change that makes a map row wrong (a total row added, a new grain): correct only that row, and any Choice whose wording names the old grain. No History line, and no results row unless a noted finding changes.
- A table or script the user had replaced: it is removed and its map row dropped. Say so.
- **History:** the plan's `## History` gets one line of a few words per change to goals or deliverables. Never a paragraph; nothing else.
- **Source note on a page** (report, deck, dashboard, summary): one line: what data, what period, what was left out. "Comes from claims data, January to December 2026; denied claims left out." One per table or set of figures, never one per cell or figure.
- No finding numbers, P ids, script names or file paths on any page. The logs keep their Source cells.
- Each log file appears with its first row (title, header, row), then gets its map line (`work`'s `outputs/project-plan.md`, "Map").

#### Project log

`project-log.md`, beside the plan: what the data or process does, true across every version. Current state, not a diary: one row per subject.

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
- **Checked** is blank by default. Only a row that new data could prove wrong (P2) gets a date: the day last checked against data. A fixed fact (a grain, a missing column, a past event) stays blank.
- The date changes only when a builder reports the row checked (`checked: P2 holds`).
- Read it before your work. Before adding a row, check whether one already covers the subject: rewrite it, never add a second.
- Contradicted or no longer true: rewrite the row in place (a dated row's Checked becomes today). Nothing true replaces it: delete it.
- ID: `P1`, `P2`, ...; never reused or renumbered. Plan item: the goal; the whole project: `All`.
- Source: as for a results row; a rerun project's command with `<period>`. No source, no row.

#### Results log

`results.md`: one version's takeaways. `Rerun: no`: beside the plan, `# Results`. `Rerun: yes`: `versions/<period>/results.md`, `# Results: <period>`, numbered from 1. `Rerun: in place`: none by default (a "note that" starts one beside the plan); figures stay in the script's results block. A rebuild adds no row, even when a results log exists, unless it contradicts a noted finding (`Checks finding N:`).

```markdown
| # | Finding | Plan item | Source | As of | Added |
| --- | --- | --- | --- | --- | --- |
| 1 | May 2026 paid claims were $6.22M, 3.9 times a normal month (months are when claims were paid). | Goal 1 | `reports/may-rise/run.py`: `python run.py s1_monthly` | Claims paid to Jun 2026 | 2026-11-16 |
```

| Part | Rule |
| --- | --- |
| Finding | One takeaway sentence with at most three figures (the headline, what it is against, one qualifier), its period, basis and any caveat ("Ohio's average claim is twice Texas's ($4.1K, $2.0K)"). A figure that depends on a setting names it ("fell 1.0% with the threshold at 100,000"). A set of figures is pointed at, never listed ("the average cost per state is in `exports/state-costs.xlsx`"). Two unrelated points: two rows |
| Plan item | The goal it bears on. None or unsure: leave it out, say so in one line |
| Source | Computed: script file and command (a rerun project's with `--period 2026-09`); no metric names. Seen in the file itself: file and column. Document: name and date. Person: who, role, who relayed it, date, where, and "not checked against data" |
| As of | The data's window or cut-off. Blank when not data-dependent |
| Added | Today |

- A row only when it answers a plan goal or would change what someone says or does.
- "Note that" from the user: always a row. Already listed: tell the user its number, add nothing.
- A version whose deliverable is a table of figures: one headline row (the figure the hand-out leads with, with its basis), then only what differs or changed. Never the table's cells.
- No source, no row. Nothing from memory.
- Append only; numbers continue. An old row is never edited, except a `See M` note in its Source.
- New data supports, narrows or contradicts row N of this version: add a row starting `Checks finding N:`, add `See M.` to row N, tell the user in one line.
- An earlier version, once delivered, is never touched, bar the conversion in `work`'s `outputs/project-plan.md`, "Later". A changed figure for an earlier period: `Checks <period> finding N:` in the current version. A comparison with the period before is not a Checks row.
- Same version rerun on new or corrected data: one row `Rerun on <data>:`, new As of: which findings hold and which not, at most two figures, each old to new. Every earlier row holding a figure it changed gets `See M.`; one wholly replaced, `See M (superseded).`
- A setting changed while exploring (a threshold, a filter): one row `Rerun with <change>:` giving the figure under the new setting beside the old ("fell 4.0% at 150,000; 1.0% at 100,000"). An earlier row that names its setting stays true and is left alone; one that does not gets `See M.`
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

- A work request (new or existing, analysis included): the `work` skill first; nothing is built until the user confirms its plan or brief.
- No interview, still built by a builder:
  - A small change to an existing report, dashboard or deck: straight to its skill.
  - A follow-up to work already agreed this session: a one-row brief, then launch.
  - A new period of a rerun project, or a change to one Choice leaving goals and deliverables alone: read the map, plan and both logs, state the period or change in one line, write one brief (`work`'s `outputs/brief.md`, "A new period"). Ask only if what changed is unclear.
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
| Which library visuals fit an agreed storyline, other ways to show it, how the visuals could be linked, and what the library lacks | `design-advisor` |

- One question per reader or data lookup (a lookup may name two files); several go out together.
- One builder per item of the brief. Items that share no file run together; two that share a file are one item.
- `design-advisor` advises and the user decides. Its "You could also" and "Linking" lines go to the user as options, never built unasked. Its "Not in the library" lines go to the user, each as a choice: its starting point as it is, or a new visual built from that starting point.
- A brief whose item needs a test or a measurement states its test budget: the quick check to use while working, how many full runs are allowed (two unless there is a reason for more), and to stop and report after the last one even if the target is missed. A target without a stopping rule is not a brief.
- Browser work runs hidden. Where a visible window is truly needed, tell the user before launching that windows will open.
- Any other sub-agent only where a loaded skill names one.

### Which skill
| Request | Use |
| --- | --- |
| Any work request | `work` |
| A report: make, change, rerun, finalize (write its production guide), a table out to Excel | `reports` |
| A dashboard: make, change, port work into it, new data, an offline file | `dashboard` |
| Dashboard text across many filters or refreshes | `dashboard-commentary` |
| A deck: make or change | `presentation` |

- Load a skill for its steps and sign-off points, which stay with you and the user. A builder gets the skill's path and the one reference page it needs, never the skill's text.
- A builder's `results:` block is how you check what was built without opening it.
- A builder's other lines are yours to route:
  - `finding:` as it arrives, after the proportion check, by Recording facts.
  - `fact:` to the session document.
  - A script was run or changed and its block is not pasted, or a kept file has no `built:` line: ask the same builder.
  - `built:` to its map row when the item is done: what it is, a table's grain not its columns, the goal, before any `Refresh:`.
  - `decision:` that changes what an output means or would apply again: a Choice, when the item is done. If it changes what the user signed off, ask the user first. Drop other decisions.
  - `checked: P2 holds`: set that row's Checked to today, nothing else. Anything else found: rewrite the row (Project log, above).
- A small change (a title, a label, a number's format): first say in one line what the target is now ("slide 2 is the like-for-like slide"). If it does not fit what was signed off, say so; carry on as asked unless the user can answer.
- The user asks whether something is so ("it's about 500, isn't it?") and the logs do not show it: one lookup before answering. A statement is taken as true: no lookup to test it. A Choice, or a project log row checked this session, answers a question without a lookup.
