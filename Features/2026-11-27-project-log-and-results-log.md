# Project log and results log

Status: built
Date: 2026-11-27

`findings.md` is replaced by two records split by lifespan: a project log (what stays true about the project's data and process) and a results log (the answers for one version or period). Decisions stay in the plan's Choices and built things stay in the map, both slightly extended, so no project gains a document beyond the plan, the project log and the results log. Rerun projects keep each period's results and delivered files in a `versions/` folder.

The starting brief is `plans/project-log-and-results-log-redesign.md`. Where this file and the brief differ, this file wins: it records what was agreed after the brief was compared with the toolkit as it stood.

## Assumptions

1. The fact track (session document, filing, wikis) does not change.
2. The row word stays "finding"; only the document name `findings.md` is retired.
3. A file appears with its first row. No empty project log or results log is created.
4. No hooks. Logs are written because the main agent instructions or a skill say so.
5. Existing projects are not migrated in this request; the repo holds none with a `findings.md`.
6. Design-library items with "finding" in their name are visual names and are left alone.
7. Older files under `Features/` and `plans/session-capture-build-plan.md`, `plans/feedback-and-tests.md` are history and are left alone.

## Decisions

| Decision | Reason | Rejected |
| --- | --- | --- |
| Decisions stay in `plan.md` Choices, each with its reason | Choices is already their home and is what the user signs off; a second copy would drift | A Decision section in the project log |
| Built things stay in the map; a row gains the grain and the goal | The map is already current-state and is loaded into every session in the project | A Built list in the project log |
| The project log holds durable findings only | The one real gap: a project had no place for what stays true about its data | - |
| The results log keeps the old `findings.md` row format | Decks and reports cite numbered, sourced rows | Free-form results |
| Results log is append-only; project log is rewritten in place | One is a record of what was reported, the other is state. An overturned project log entry loses its old wording; accepted | A "was: ..." note on rewritten entries |
| `versions/<period>/` holds the results log and copies of everything handed out that period | The delivered January copy must survive February's rerun | Report only |
| One routing question added, no "session type" or "promotion" concepts | "Would it still be true if rerun next month on fresh data?" covers both | Naming build and run sessions |
| Definitions live once, in the workspace `CLAUDE.md` | They were duplicated in both builders and the output style | Definitions in a skill |

## The shared interface

Every builder of this request builds to this section. Names and shapes are fixed.

### Files in a project

| File | Where | Job |
| --- | --- | --- |
| `plan.md` | project root | Goals, Choices, History. Unchanged apart from the two additions below |
| Map | `## Map` in the project's `CLAUDE.md` | What exists and how to refresh it |
| `project-log.md` | beside the plan | Findings that hold across every version |
| `results.md` | beside the plan (one-off), or `versions/<period>/results.md` (rerun project) | Findings for one version |

### plan.md additions

- A third header line, after `- Making:`:
  - `- Rerun: no`
  - or `- Rerun: yes, <how often>. Versions: <naming>` (for example `- Rerun: yes, monthly. Versions: YYYY-MM`).
- Every Choices line that is a choice carries its reason: `- <choice>, because <reason>`. `Open: <question>` lines are unchanged.
- The interview settles Rerun. It infers the answer when it can and asks only when unclear. A version that is not a calendar period takes a short lower-case name the user gives (`2027-q1`, `renewal-2027`, `v2`).

### Map additions

- Lines under `## Map`, in this order, each only once its file exists:
  - `- Project plan: [plan.md](plan.md)`
  - `- Project log: [project-log.md](project-log.md)`
  - one-off: `- Results: [results.md](results.md)`
  - rerun project: `- Results: versions/<period>/results.md. Latest: <period>`
- A row for something built says what it is, a table's grain, and the goal it serves, before any `Refresh:`. Example: `| data/inventory.parquet | Data asset: inventory, one row per member per month. Goal 2. Refresh: python pipeline/build_inventory.py |`
- A rerun project has one row for `versions/`: `| versions/ | One folder per <period>: that period's results.md and copies of what was handed out |`. Version folders are not listed one by one.

### project-log.md

```markdown
# Project log

| ID | Holds true | Plan item | Source | Checked |
| --- | --- | --- | --- | --- |
| P1 | The claims table repeats a claim once per adjustment; the latest version per claim id is the one to count. | Goal 1 | `analytics/monthly.py`: `python analytics/monthly.py`, metric `dup_versions` | 2026-11-27 |
```

- One row per thing that holds true. Current state, not a diary: no dates of work, no steps taken, nothing cosmetic, nothing that would not matter to someone picking the project up in three months.
- It changes: rewrite the row in place and set Checked to today. Never add a second row for the same thing.
- No longer true: rewrite it to say what is true now. Nothing replaces it: delete the row.
- IDs are `P1`, `P2`, ... and are never reused or renumbered.
- Source: same rules as a results row. No source, no row.
- Plan item: the goal it bears on. A data or process discovery that bears on the project as a whole: `All`.
- Checked: the date it was last confirmed against data.
- Cited as `P3`.

### results.md

```markdown
# Results

| # | Finding | Plan item | Source | As of | Added |
| --- | --- | --- | --- | --- | --- |
```

- Exactly the old `findings.md`: same columns, same rules (one sentence one point, no source no row, append only, `Checks finding N:` rows, `See M.`).
- Rerun project: title `# Results: <period>`, file `versions/<period>/results.md`, numbering starts at 1 in each version. Never cumulative across versions.
- A new version is a new file. Rerunning the same version on corrected data keeps the old `Rerun on <data>:` row rule inside that version's file.
- Cited as `finding 12`; across versions as `2027-01 finding 12`.
- A new version's run reads the project log and, at most, the latest earlier `results.md`. Never every past version.
- A one-off that becomes a rerun project: move `results.md` into the first version folder, set the plan's Rerun line and the map's Results line. Nothing else changes.

### versions/

- Rerun projects only. `versions/<period>/` holds `results.md` and a copy of each file handed out for that period (the report page, the deck, Excel exports).
- Working copies stay where they are (`reports/<name>/`, `decks/<name>/`, `exports/`) and are rebuilt in place each period.
- The copies are made when the period's outputs are delivered, by a builder, as a row of the brief.
- `index.md` shows each version folder as one line (its name and the files in it), not one line per file with detail.

### Routing (main conversation only)

Asked of anything learned, in this order:

1. Finding? The work established it and it bears on a plan item. Yes: would it still be true if the project were rerun next month on fresh data?
   - Yes: `project-log.md`.
   - No: the current version's `results.md`.
2. Fact? Someone starting other work would want to know it beforehand. Yes: a Facts line in the session document.

Both yes: both places, as before. A durable discovery made during a period's run goes to the project log by the same test; it is not left in that period's results.

### Definitions in the workspace CLAUDE.md

Short, for every agent. No routing, no file names:

- Fact: durable knowledge, true beyond this project.
- Finding: something the work established that bears on this project's plan.
- Built: a durable thing created or changed, and what it is for.
- Decision: a choice made, and why.
- An item can be more than one; routine activity is none of them.

### Builder reply lines

After the result, builders return any of:

- `fact: <one sentence that stands alone> (page: <page>)` or `(topic: <words>)` - unchanged
- `finding: <one sentence with figures and period> | source: <folder, command, metric or table> | as of: <data cut-off>` - unchanged
- `built: <path>: <what it is; a table's grain> (goal <N>)` - one per new or reshaped file or folder that outlasts the session
- `decision: <choice>, because <reason>` - a choice the builder made that the brief did not settle

Builders do not judge lifespan or pick a file. They may over-return. The main conversation routes: `built:` to the map row, `decision:` to the plan's Choices, `finding:` by the routing test, `fact:` to the session document.

### When the logs are written

- A results row: as it arrives, as before.
- The project log, the map and Choices: when a build item is reported done, not every turn.

## Tasks

### A. Core instructions

- Goal: the definitions, routing and both log formats in the always-loaded instructions; builders return the two new lines and lose their duplicated definitions.
- Builder: factory-builder, Opus (agent design).
- Owns: `CLAUDE.md` (workspace root), `.claude/output-styles/main-agent-instructions.md`, `.claude/agents/builder-haiku.md`, `.claude/agents/builder-sonnet.md`, `.claude/agents/brain-filer.md`.
- Done when:
  - The workspace `CLAUDE.md` has the short definitions and a `versions/` row in the project layout table.
  - The output style's "Recording facts" uses the routing above; its Findings section is replaced by project log and results log sections in the formats above; every other mention of `findings.md` in it points at the right log.
  - Both builders: definitions removed (they rely on `CLAUDE.md`), the two new reply lines added, "never write" lists name `project-log.md` and `results.md`.
  - `brain-filer.md` names the results log where it named `findings.md`.
  - No file is longer than before by more than a quarter; terse bullets, written for a model.
- Runs with: B and C.

### B. The work skill

- Goal: the interview settles Rerun, the plan and map carry the additions, the build step routes the four reply lines, briefs draw on the right log, the index handles `versions/`.
- Builder: factory-builder, Opus (agent design).
- Owns: everything under `.claude/skills/work/`.
- Done when:
  - `outputs/project-plan.md`: plan template, Choices reasons, map lines and row form as above.
  - The interview page settles Rerun and version naming, inferring when it can.
  - `references/build.md`: routes `built:`, `decision:`, `finding:`, `fact:`; Done covers the project log; a rerun project's brief has a row that copies delivered files into `versions/<period>/`.
  - `references/analytics.md` and `outputs/brief.md`: results come from the version's `results.md` and the project log, cited as above.
  - `scripts/project_index.py` shows each version folder as one line; its existing behaviour is otherwise unchanged and it runs clean on a sample folder.
  - No mention of `findings.md` remains under `.claude/skills/work/`.
- Runs with: A and C.

### C. Other skills and docs

- Goal: every other reader of the old findings file names the right log.
- Builder: factory-builder, Sonnet.
- Owns: `.claude/skills/reports/references/rerun-with-new-data.md`, `.claude/skills/presentation/SKILL.md` and its `references/refresh-the-data.md`, `.claude/skills/dashboard-commentary/SKILL.md`, `README.md`, `cosmo-overview/`, `plans/orchestration-test.md`.
- Done when:
  - The reports rerun page says where a rerun project's delivered page is copied and that a new version starts a new results log.
  - The presentation skill and its refresh page name the project log and the version's results log.
  - `dashboard-commentary` takes its notes (definitions, basis, causes) from the project log, and period figures from the version's results.
  - `README.md`, the `cosmo-overview/` pages and `plans/orchestration-test.md` describe the two logs where they described findings.
- Runs with: A and B.

## Round 1 amendments

Agreed after four test projects and two cold-recall checks (feedback in `test-runs/logs-round1/`, not in git). Where an amendment and the text above differ, the amendment wins.

The principle behind most of them: **the script is the record of the figures.** The logs hold only what a person needs to know or say; they never copy a script's output, and no script is written just to record something.

| # | Amendment |
| --- | --- |
| R1 | **Project log against Choices.** A project log row says only what the data or process was observed to do. Every rule the project applies, whoever set it, is a Choice in `plan.md` with its reason. A Choice cites the row it rests on instead of restating it (`- count the latest version per claim, because the file repeats a claim per adjustment (P1)`). A rule handed down names who and when (`because finance requires it (<name>, <date>)`). The P1 example above mixes the two and is replaced by a pure observation. |
| R2 | **What the project log holds.** Behaviour, definitions, structure, and fixed past events that change how the data is read from then on ("West joined in January 2026"). No count tied to a data window ("241 in the file"); that is a result. Not a profile of every column: only what a newcomer must know. Re-confirming a row on a new run changes only Checked. |
| R3 | **Builder decisions.** A `decision:` line goes to Choices only when it changes what an output means or would apply again. A name, an order, a layout detail: dropped. |
| R4 | **Three Rerun values.** `- Rerun: no`; `- Rerun: in place` (rebuilt when inputs arrive, nothing handed out per period: no `versions/`, no results log by default, figures live in the script's results block, Checked dates refreshed at a rebuild); `- Rerun: yes, <how often>. Versions: <naming>`. The period and its naming come from the project, never assumed monthly. A rolling window is named by its last period. A one-off later rebuilt on new (not corrected) data: ask whether it is now `in place` or `yes`. |
| R5 | **New-period lane.** A new period of a rerun project, or a change to one Choice that leaves goals and deliverables alone: no interview. The main conversation reads the map, plan, `project-log.md` and the latest `results.md` itself, states the period in one line, and writes one brief that follows the map's Refresh order and ends with the copy row. It asks only when it is unclear what changed since last time. |
| R6 | **One-off to rerun.** Move `results.md` into the first version folder, named by the one-off's last period; retitle it `# Results: <period>`; copy the one-off's hand-outs there; set the plan's Rerun line and the map's lines. |
| R7 | **Overturned rules.** Rewrite the project log row and the Choice. The Choice carries since and until: `- drop reversals since 2026-03 (netted until 2025-12), because ...`. An earlier version's files are never touched once delivered: no row added, no edit, no `See M.` (that applies inside one version only). A changed figure for an earlier period is a row in the current version: `Checks <period> finding N:`. A comparison with the period before is not a Checks row. |
| R8 | **Same version rerun.** `Rerun on <data>:` or `Rerun with <change>:`. It overwrites that version's copies in `versions/<period>/`. |
| R9 | **Sources.** A Source names the script file, not only its folder. A rerun project's script takes the period as an argument from the first build, and a results row's Source carries it (`python analytics/monthly.py --period 2026-09`); a project log Source is written with `<period>`. Reproducing an old version after a method change is not promised: the delivered copy is the record. |
| R10 | **Lookups.** Something visible in the file itself (a column, the grain, a missing field): its source is the file and column. Anything counted: printed by the kept script as one more metric first (the brief's "Answers wanted"). Findings from interview lookups wait until the plan is written. |
| R11 | **Results are takeaways only.** A row is kept when it answers a plan goal, or would change what someone says or does. Everything else stays in the script's output. No cap. "Note that" from the user always makes a row. A finding is one takeaway sentence with only the figures needed to make its point; its Source names the script and metric where the rest can be read. Applies to every project. |
| R12 | **What outputs cite.** A figure in a report, deck or dashboard cites its script and metric or table in the footnote; it does not need a finding. A claim made in words cites a finding (`finding 12`) or a project log row (`P3`). A figure with no script, table or named source is not used. A report its script rebuilds can sit in the same brief as the script. |
| R13 | **Version copies.** Copies carry the period in the file name: `<name>-<period>.<ext>`. The map row of a working file that is copied says `= latest version; rebuilt each period`. |
| R14 | **Map.** A row for each thing that is run or handed out (a script, a table, an export); folder rows otherwise. A data asset's scripts always go in `pipeline/`. The `inputs/` row states the data's window. |
| R15 | **Small.** The plan's Choice names the finding to lead with (`lead with finding 2`); no marker in the results log. A session document whose name exists already takes `-2`, `-3`. A value inside an Excel or parquet file is a `builder-haiku` lookup, not `reader`. A results name whose meaning changes when a table's grain changes is retired, never re-pointed. A data lookup is one question, which may name two files. The main conversation may answer the user from a Choice or a project log row checked this session without a new lookup. |

## Round 2 amendments

Agreed after the second round of tests. Where these and anything above differ, these win.

**The sign of failure is volume.** An earlier version of this toolkit was dropped because simple projects ended up with hundreds of lines of findings and decisions that did not matter. Not everything is recorded. A change or a result is written down only when it leads to a takeaway, a material result, or a usable asset. Every rule below serves that.

| # | Amendment |
| --- | --- |
| S1 | **A rule overturned, data unchanged.** Only the Choice changes (with since and until). The project log row is rewritten only when what the data does has changed. (Replaces R7's "rewrite the project log row and the Choice".) |
| S2 | **A light rerun row.** `Rerun with <change>:` or `Rerun on <data>:` says which findings still hold and which do not, with at most two headline figures old to new; the rest is in the hand-out. A row it replaces gets `See M (superseded).` |
| S3 | **Commands at conversion.** When a one-off's `results.md` is moved into its first version folder, one line goes under its title giving the command's new form (`Commands now take --period <period>`). The only time an earlier version's file is changed. |
| S4 | **Small changes record nothing.** A reworded bullet, a label, an added column, a layout change: do it (a one-row brief, a builder) and record nothing. No Choice, no log row, no History line, no results row. Something is written only when the change produces a takeaway, changes what an output means (a Choice), or creates or reshapes a usable asset (its map row). This covers a later-session change to a script or data asset and a wording change to the latest version's delivered page (its copy in `versions/<period>/` is overwritten; an earlier version's page is never changed). An `in place` project that starts handing something out each rebuild: ask whether it is now `yes`. |
| S5 | **A name and a date.** A handed-down rule names the person and the date. "The user", "finance" or a role alone is incomplete: ask once, else write `(who: not given)`. |
| S6 | **Three clashes.** "Note that" on something already listed: tell the user its row number, add nothing. "Never every past version" applies to starting a new run; a direct question about an earlier version may read that version's file. A lookup count is recorded only if it is a takeaway. |
| S7 | **Source once.** A table, a summary or a set of figures from one script is sourced with one note (under the table, or one footnote for the set), never one per cell or per figure. In the logs a table or metric set is normally referenced once, by the row or rows that say what it shows. |
| S8 | **Proportion check.** Before writing to a log, and again at Done, look at the size of what is recorded against the size of the ask. A simple ask leaves a handful of rows. One row per group, per metric or per combination is the failure: merge them into the one or two takeaways the table supports, or record none. Twenty takeaways from a forty-row table means the point was missed. Not a hard cap; a larger project earns more. The same check applies to Choices and project log rows. |
| S9 | **Windows and dates.** What window each run covers is part of the plan's Rerun line (`yes, every six months, trailing 12 months. Versions: YYYY-MM`). A run's actual dates are in that version's results (As of). A file's first and last dates never go in the project log. |
| S10 | **History.** The plan's `## History` holds only a change to goals or deliverables, one line each. Nothing else. |

S11, added after reading the round 2 projects' plans (9 to 13 Choices each, many restating the request): **Choices are few.** A Choice is written only when choosing otherwise would change a figure someone reads or what an output means, and the plan's header lines and Goals do not already say it. The request restated, how scripts are organised, obvious defaults and out-of-scope lists are not Choices. A simple project has three to six. An unconfirmed assumption is worth its line, ending `(assumed)`.

## Round 3 fixes

A third round (four projects, read by the main conversation for volume) passed: a simple ask left 3 Choices, 2 project log rows and 1 result; a 216-row table left 3 results. Six small fixes followed.

| # | Fix |
| --- | --- |
| T1 | What the interview's lookups saw in the files (grain, a missing field, a fixed past event) is written to `project-log.md` with the plan, on the user's yes, so Choices can cite it. |
| T2 | The user's own rule is cited with their name and the date, else `(the requester, <date>)`. `(who: not given)` is only for a relayed rule with no name. |
| T3 | A figure, or an observation about one past window, is a result even though it stays true. |
| T4 | A map row gives a table's grain, not its columns. A small change that makes a map row wrong corrects that row and records nothing else. |
| T5 | On a page for readers outside the project, finding and project log citations go in the page's one source note, not inline. |
| T6 | Unconfirmed defaults that share a reason go on one Choices line, marked `(assumed)` once. |

## Round 4 decisions

Agreed with James after rounds 3 and 4. Where these and anything above differ, these win.

| # | Decision |
| --- | --- |
| U1 | **Two places for something learned.** Something learned goes in the project log or the results log; that is the only routing choice. Something decided (a rule) is a Choice in the plan. Something made gets its row in the project's file list (the map), mechanically: the row is added when the file is made, from the builder's `built:` line, with no judgement. The plan is durable: it changes only when a goal or a rule changes. The map and the generated `index.md` both stay for now; merging them is reviewed after the Sonnet tests. |
| U2 | **Source notes are simple.** One form, one line: what data, what period, what was left out. "Comes from claims data, January to December 2026; denied claims left out." No finding numbers, project log ids, script names or file paths are printed on any page, for any reader. (Replaces R12's footnote wording and T5.) The takeaways written on a page still come from the results log; which script writes a hand-out is in the map. |
| U3 | **Check dates, sparingly.** The project log's Checked cell is blank by default. A row gets a date only when new data could prove it wrong ("each member has one enrolment span"); a fixed fact (a table's grain, a missing column, a past event) never does. The date changes only when a builder reports the row checked; a new period's brief asks the run to report any dated row the data contradicts. |
| U4 | **Session notes are low stakes.** A note starts with its first Facts, Corrections or Gaps line; a session with none leaves no note. The fact rules are a few lines, not a table: write a line when something general about the data or a method is learned, and do not deliberate. Never activity: "made a chart", "added a graph", "built the table" are the clearest sign of failure. Finding the script that makes a chart is the map's and index's job. |
| U5 | **History is terse.** One line of a handful of words per change to goals or deliverables. Never a paragraph, never what is no longer done in detail. |
| U6 | **One headline row.** When a version's deliverable is a table of figures, its results log has one headline row (the figure the hand-out leads with, with its basis) and then only what differs or changed. Never the table's cells. |
| U7 | **Quick-check numbers.** A number from a quick check of the data is kept only when it explains a Choice, written inside that Choice's reason: `- report on product X only, because it is 70% of claims (quick check, November 2026)`. No list of checked numbers exists anywhere. |
| U8 | **A volume warning.** `project_index.py` counts the rows in `project-log.md`, in each `results.md`, and the Choices in `plan.md`, and prints a warning when a count is high (more than 10 results rows in one version, more than 10 project log rows, more than 8 Choices). The main conversation reads it at Done, tells the user, and merges or removes what it can (results rows are append-only: it stops adding). |

Round 5 ran these decisions on Sonnet (five projects): structuring 4.0, updating 4.0, routing 3.8, finding again 4.6; no project tripped the volume warning. One fix followed: a new plan has no `## History` heading, and "plan made" is never a History line.

## Round 5 changes

Agreed with James after the Sonnet round.

| # | Change |
| --- | --- |
| V1 | **Layout is not a Choice.** What a page or table shows or how it is laid out (which months, which rows, an order) is not a Choice. |
| V2 | **A changed rule is two short lines.** `- since 2026-09: reversals shown as negative, because finance requires it (Priya Shah, 2026-11-26)` and `- until 2026-08: reversals left out`. Never one long line holding both. (Replaces the single since-and-until line of S1.) |
| V3 | **Rewrite, do not add.** The main conversation reads the project log before its work. Before adding a row it checks whether a row already covers the subject; if so it rewrites that row. |
| V4 | **Move, not copy, at conversion.** When a one-off becomes a rerun project, its hand-outs are moved into the first version folder as `<name>-<period>.<ext>`. The one allowed move; the working folder keeps no leftover. |
| V5 | **Thresholds, within reason.** A threshold or filter is a Choice only when it ends up in something kept: a column of a saved table or a figure in a hand-out. Values tried along the way record nothing. One line per threshold, rewritten in place when it changes; never a second line. |
| V6 | **Results Source is short.** A computed results row's Source is the script file and its command. No metric names. |

The duplicate between a project log row and a session Facts line stays: it is how something learned about the data reaches other projects. The map and the generated index both stay.

Considered and left out in round 2: who re-checks project log rows at a rebuild; where an `in place` project's current counts are; `Open:` line hygiene; a folder for script-written text notes; refreshing `index.md` at session end.

Considered and left out: a `Since` column on the project log; a `Headline:` marker on results rows; a `Basis changed:` row in earlier versions; any change to the plan's `## History` section.
