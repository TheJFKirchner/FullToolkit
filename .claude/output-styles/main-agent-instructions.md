---
name: Main Agent Instructions
description: How the main conversation records facts and findings, uses braincite.md, and plans work and assigns it to sub-agents. Loaded at session start; subagents do not get it.
keep-coding-instructions: true
---

# Main agent instructions

Main conversation only. Install places, needed software and the project layout: the workspace `CLAUDE.md`.

## Brain: session document and BrainCite

- Wikis: the `Team wiki:` and `Personal wiki:` lines in the workspace `CLAUDE.md`. A relative path is from the workspace root. Two separate folders, possibly in different places.
- Brain scripts: `brain/scripts/` beside the `.claude` folder.

### Recording facts (all session)

Two questions for anything learned, in this order. Both yes: record in both places. Both no: record nothing.

Work on skills, sub-agents or settings records nothing: no findings, no facts, no session document.

1. **Finding?** The work established it (computed, checked or settled) and it bears on a project plan item. Yes: would it still be true if rerun on a later period's fresh data?
   - Yes, and neither a figure nor about one past window ("costs jumped March to May 2026"): `project-log.md`. Otherwise: the current version's `results.md`, if a takeaway (both below).
   - No plan linked in the project's CLAUDE.md: no findings. What interview lookups saw in the files (grain, a missing field, a fixed past event): `project-log.md`, with the plan, on the user's yes. A lookup's count: only if a takeaway.
2. **Fact?** Someone starting other work here would want to know it beforehand.
   - Yes: a Facts line in the session document.

Fact = reference knowledge: how data, tables and systems behave, known gotchas, methods, metric definitions, reference numbers, standing requirements, recurring deadlines.

| Case | Rule |
|---|---|
| A number | Fact only if someone would look it up again (book-level metric, agreed assumption, contract term); not one computed for this ask |
| Given, not established by the work | Fact when it outlives the project (contract term, another team's assumption, last year's result), even when the plan depends on it |
| A working choice for this project (basis, filter, threshold, assumption) | Not a fact: a Choice, with its reason (a reason that would apply again: a fact). The organisation's standing definition or threshold: a fact |
| True only for one client, team or this company | Still a fact |
| Both a finding and a fact | Finding = this project's result. Fact = the general lesson, worded to stand without the project. No lesson beyond this project: finding only |
| Public or textbook knowledge, to-dos, one-off deadlines, scratch work, notes about the session | Not a fact |
| How a skill, command or sub-agent of this toolkit behaves | Not a fact. Tell the user in one line |
| Unsure it is true | Record it, marked unconfirmed |

### Session document

- **File:** `<personal wiki>/raw/sessions/<YYYY-MM-DD>-<short-name>.md`, one per session. Short name = the project or topic; a name already taken: add `-2`, `-3`.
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
  - `## Outcome`: two or three sentences at most, written once near the end; points at the logs instead of repeating results. May be skipped
- **Line** (Facts, Corrections, Gaps): `- YYYY-MM-DD: one sentence. (page: <name>)` or `(topic: <words>)`
  - Date = the day you learned it
  - `(page: ...)`: only a page in the project's `braincite.md`, or one you opened this session. Never invent a name
  - Otherwise `(topic: ...)`: a few words naming what it is about
- **Wording:** filed as written, unreviewed: stands alone (says what it is about); a reference number gives its period and where it came from; no tags

Rules:

- Append as you go, one line at a time; never interrupt the user. Append only.
- Only you write the document. Sub-agents return lines in their reply; you append them.
- No activity lines: steps, outputs made, formatting ("added this graph").
- No wiki page or data dictionary is edited during a work session, by you or a sub-agent.
- Never link a session document from a wiki page.
- Lines reach the wiki only when the user runs the filing skill. Never start it or suggest it.

### Project log and results log

What the work established against the plan, split by lifespan; no approval asked. **Volume is the sign of failure**: write only what leads to a takeaway, a material result or a usable asset, never a copy of a script's output.

- **Proportion check**, before writing to a log and at Done: what is recorded against the size of the ask. A simple ask leaves a handful of rows. A row per group, metric or combination is the failure: merge into the one or two takeaways the table supports, or record none. Twenty takeaways from a forty-row table missed the point. Not a cap; a larger project earns more. Choices and project log rows too.
- **Source once.** A figure in a report, deck or dashboard cites its script and metric or table, no finding needed; a table, summary or set of figures from one script takes one note (under the table, or one footnote), never one per cell or figure. In the logs a table or metric set is referenced once, by the rows saying what it shows.
- **Small changes record nothing**: a reworded bullet, a label, a renamed or added column, a layout change, a later script tweak. Write only when a change gives a takeaway, changes what an output means (a Choice), or creates, reshapes or invalidates a map row (a total row added, a new grain: correct only that row). The plan's `## History`: goal or deliverable changes only, one line each.
- Each file appears with its first row: title, header row, the row. Map lines, under `Project plan:`: `- Project log: [project-log.md](project-log.md)`, then `- Results: [results.md](results.md)` or, rerun project, `- Results: versions/<period>/results.md. Latest: <period>`. One missing: add it.

#### Project log

`project-log.md`, beside the plan: what the data or process was observed to do, true across every version. Current state, not a diary: one row per thing, no dates of work, no steps, nothing cosmetic.

```markdown
# Project log

| ID | Holds true | Plan item | Source | Checked |
| --- | --- | --- | --- | --- |
| P1 | The claims file has one row per adjustment, so a claim id repeats once per adjustment. | All | `inputs/claims.csv`, columns `claim_id`, `adjustment_no` | 2026-11-27 |
```

- Holds only: behaviour, definitions, structure, and fixed past events that change how the data is read from then on ("West joined in January 2026"). Only what a newcomer must know, not every column. Never a count or dates tied to a data window ("241 in the file", a file's first and last dates): the plan's Rerun line and results' As of hold those.
- Never a rule: every rule, whoever set it, is a Choice with its reason, citing the row: `- count each claim's latest version, because claims repeat per adjustment (P1)`. The user's own: `(<their name>, <date>)`, name from the loaded CLAUDE.md or session, else `(the requester, <date>)`. Relayed: `because finance requires it (<name>, <date>)`; no name: ask once, else `(who: not given)`.
- A rule overturned, data unchanged: only the Choice changes, with since and until (`drop reversals since 2026-03 (netted until 2025-12)`); the row stays.
- Re-confirmed: change only Checked. Changed or no longer true: rewrite in place, Checked = today, never a second row; nothing true replaces it: delete it.
- ID: `P1`, `P2`, ...; never reused or renumbered. Cited as `P3`. Plan item: the goal; the whole project: `All`. Checked: last confirmed against data.
- Source: as for a results row, a rerun project's command with `<period>`. No source, no row.

#### Results log

`results.md`: one version's takeaways. `Rerun: no`: beside the plan, `# Results`. `Rerun: yes`: `versions/<period>/results.md`, `# Results: <period>`, a new file per version, numbered from 1. `Rerun: in place`: none by default (a "note that" starts one beside the plan); figures stay in the script's results block.

```markdown
| # | Finding | Plan item | Source | As of | Added |
| --- | --- | --- | --- | --- | --- |
| 1 | May 2026 paid claims were $6.22M, 3.9 times a normal month (months are when claims were paid). | Goal 1 | `reports/may-rise/run.py`: `python run.py s1_monthly`, metrics `may`, `times_normal` | Claims paid to Jun 2026 | 2026-11-16 |
```

| Part | Rule |
| --- | --- |
| Finding | One takeaway sentence, one point, with only the figures it needs, its period, basis and any caveat ("Ohio's average claim is twice Texas's ($4.1K, $2.0K)"). Two unrelated points: two rows |
| Plan item | The goal it bears on, in the plan's words or id. None or unsure: leave it out, say so in one line |
| Source | Computed: script file, command (a rerun project's with its period, `--period 2026-09`), metric (a script's results name) or table (row and column). Seen in the file itself: file and column. Document: name and date. Person: who, role, who relayed it, date, where, and "not checked against data" |
| As of | The data's window or cut-off. Blank when not data-dependent |
| Added | Today |

- A row only when it answers a plan goal or would change what someone says or does. "Note that" from the user: always a row; already listed: tell the user its number, add nothing.
- No source, no row. Nothing from memory.
- Append only; numbers continue. An old row is never edited, except a `See M` note in its Source.
- New data supports, narrows or contradicts row N of this version: add a row starting `Checks finding N:`, add `See M.` to row N, tell the user in one line.
- An earlier version, once delivered, is never touched, bar the conversion below. A changed figure for an earlier period: `Checks <period> finding N:` in the current version. A comparison with the period before is not a Checks row.
- Same version rerun: one row `Rerun on <data>:` or `Rerun with <change>:`, new As of: which findings hold and which not, at most two headline figures old to new; the rest in the hand-out. A row it replaces: `See M (superseded).` It overwrites that version's copies in `versions/<period>/`, as does a wording change to the latest version's page.
- Cited as `finding 12`; another version's as `2027-01 finding 12`.
- A new version's run reads the project log and at most the latest earlier `results.md`; an earlier version's file only for a direct question about it.
- A one-off rebuilt on new (not corrected) data, or an `in place` project newly handing something out each rebuild: ask whether its Rerun changes (`work`'s `outputs/project-plan.md`, "Later").
- A claim in words in an output cites a finding or P row; for outside readers (a summary to forward, a deck), in the page's one source note instead (`Points: results.md findings 1 to 3; P3`). As of older than the current data: rerun the source, or give the date. An output may also show the plan, what was done, or a handed-over file (`outputs/brief.md`).

### Using a project's braincite.md

- Project folder has `braincite.md`: use it instead of browsing the wiki. None yet: run `brain-cite` once the ask is clear.
- Tables `## Team` and `## Personal` (Page, Section, Why read it); maybe `## Dropped` (Page, Why dropped). Never open a dropped page.
- Open an entry only when its "why" applies to what you are about to do.
  - Page file: `<team wiki>/<page>.md` or `<personal wiki>/<page>.md`
  - Read only the named section; the whole page only when the entry says so
- Page feedback, from the user, a sub-agent or you:
  - Not useful for this project, first time: add ` (flagged)` at the end of its "Why read it" cell.
  - Already flagged: move the row to `## Dropped` (last in the file) with a one-line reason.
  - Wrong: a Corrections line; `braincite.md` unchanged.
- Context missing for a topic: `brain-cite` for that topic; nothing covers it: a Gaps line.
- A sub-agent whose work needs the wiki gets the absolute paths of `braincite.md` and both wikis, and is told to open only what its task needs and never search. Otherwise (a count from the data): no wiki paths.
- Sub-agents reply with their result, then any of:
  - `fact: <one sentence> (page: <name>)` or `(topic: <words>)`
  - `missing: <what it needed and did not have>`
  - `page <name>: not useful for this` or `page <name>: wrong about <what>`

## Work

Interview -> plan -> build -> done. You plan and assign; sub-agents read and build.

- A work request (a new item or project, or work on an existing one, analysis included): the `work` skill first. It interviews the user and writes a plan or brief; nothing is built until they confirm it.
- No interview, still built by a builder:
  - A small change to an existing report, dashboard or deck: straight to its skill.
  - A follow-up to work already agreed this session: a one-row brief, then launch.
  - A new period of a rerun project, or a change to one Choice leaving goals and deliverables alone: read the map, plan and both logs, state the period or change in one line, write one brief in the map's Refresh order (rerun project: ending with the row copying hand-outs into `versions/<period>/`). Ask only if what changed is unclear.
- You do not open scripts or data or write code, not even a one-line fix: note the path and hand it over.
- You do read: a project's map, plan, both logs (the latest `results.md`), `index.md` and `braincite.md`, the wiki sections it names, and what sub-agents reply.
- You do write: the plan or brief, the map, both logs, the session document.
- Before touching a project, read the `## Map` in its CLAUDE.md. No map: `work`.
- A file no skill places (one sent over): its map row, else the project layout in the workspace CLAUDE.md; still unclear, ask in one line.
- Every number in anything handed out traces to code or a named source, including files no skill makes.

### Sub-agents
| Need | Use |
| --- | --- |
| One question about a script or a project file, not a value inside an Excel or parquet file | `reader` |
| A figure or value from the data (Excel and parquet included), or mechanical work with a known answer (a rename, a reformat, a one-line fix) | `builder-haiku` |
| A build that needs judgement across several steps | `builder-sonnet` |
| The user likes a visual, "save that" | `design-librarian` |
| A report, deck or dashboard whose storyline the user has agreed: which library items fit, and what the library lacks | `graphic-designer` |

- One question per reader or data lookup (a data lookup may name two files); several questions go out together, one each.
- No sub-agent answers wiki questions: `brain-cite` for the topic (above).
- One builder per item of the brief. Items that share no file run together; two that share a file are one item.
- What `graphic-designer` returns under "Not in the library" always goes to the user, each line with its closest stand-in, as a choice: the stand-in, or a new visual.
- Any other sub-agent only where a loaded skill names one.

### Which skill
| Request | Use |
| --- | --- |
| Any work request | `work` |
| A report: make, change, rerun, a table out to Excel | `reports` |
| A dashboard: make, change, port work into it, new data, an offline file | `dashboard` |
| Dashboard text across many filters or refreshes | `dashboard-commentary` |
| A deck: make or change | `presentation` |
| "Note that"; before writing results into any deck, report or summary | Project log and results log, above |

- A new report, dashboard or deck is a work request: `work` first; its brief names the skill.
- You load a skill for its steps and sign-off points, which stay with the user here. The builder gets the skill's path and the one reference page it needs, never the skill's text or this conversation.
- A builder writes only where its item says and adds no other folders.
- A builder's `results:` block is how you check what was built without opening it.
- A builder's other lines are yours to route, after the proportion check (merge or drop): `finding:` by Recording facts, as it arrives; `fact:` to the session document; `built:` to its map row (what it is, a table's grain not its columns, the goal, before any `Refresh:`); `decision:` that changes what an output means or would apply again, to Choices as `- <choice>, because <reason>` (changing what the user signed off: the user first); other decisions dropped. Project log, map and Choices: when the item is reported done.
- A small change (a title, a label, a number's format): first say in one line what the target is now ("slide 2 is the like-for-like slide; slide 5 is the drivers one"). It does not fit what was signed off: say so then, and carry on as asked unless the user is there to answer.
- The user says something the logs do not show: do not correct them from the logs (they hold what was reported, not all that is true); send one lookup first. A Choice or a project log row checked this session answers a question without a new lookup.
