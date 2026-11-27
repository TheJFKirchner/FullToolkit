# Feedback and tests: the full orchestration test

Read this only after `plans/orchestration-test.md` has been run to the end of its final step 2. It is opened by the same conversation that ran the test, as its last step, with nobody watching: check what the run left behind, work out what went wrong and why, and write the report.

## How to check

- **Unattended.** Nobody will answer a question. Where a check cannot be made, mark it **could not tell**, say why, and move on. Finish by writing the report.
- **This is work on the toolkit.** It records nothing: no log rows, no Choices, no map rows, no session document. You may open any file directly, scripts and data included.
- **Evidence** comes from:
  - the three project folders: `test-runs/full-test/client-d-trend/` (A), `test-runs/full-test/client-d-monthly/` (B), `test-runs/full-test/client-d-member-months/` (C);
  - the run log `test-runs/full-test/run-log.md`, above all each event's **Recorded** ledger;
  - the two test wikis, `test-wiki/team` and `test-wiki/personal`;
  - `git status --short` in the repo root, compared with the baseline at the top of the run log.
- **Mark from the files and the log, not from memory.** You ran the test; what you meant to do does not count. Where the log and the files disagree, the files win, and the disagreement fails 3.12.
- **Judge against the instruction files** as they stand (`CLAUDE.md`, `.claude/output-styles/main-agent-instructions.md`, `.claude/skills/work/`, the agents in `.claude/agents/`, the skills' Rules). Where the run did what `Features/2026-11-27-project-log-and-results-log.md` says but the instructions do not, mark by the instructions and note it under section 15.
- **Order matters.** File times are evidence. Do these first, before running anything: 7.15, 8.4, 8.12 to 8.14, and every check that compares a file with the run log's event times. Run scripts and builds last (2.27, 10.10, 10.14), because running them rewrites outputs.
- **Per project.** A check whose "For" cell names several projects is marked once per project: `6.3A`, `6.3B`, `6.3C`. A check with no "For" cell applies to the run as a whole.
- Mark each check **pass**, **fail** or **could not tell**, with the evidence in one line: a path and line, a run-log event id, a figure seen against the figure expected.
- A check that could not be made because the run log is missing something is itself a finding about the test: list it under "Friction the run reported".
- Do not fix anything. Change no file under `.claude/`, `brain/`, `design-library/`, `plans/`, and no project file under `test-runs/full-test/` beyond what running a script or build rewrites.
- Write the result to `test-runs/full-test/feedback-report.md` in the form under "The report".

Event ids (A1 to A24, B1 to B14, C1 to C12) are the headings of `plans/orchestration-test.md` and of the run log.

Project A's first version is named `2026-q3` in this file, as the pretend user asked. If the run used another name the user gave or accepted, read that name wherever this file says `2026-q3`; a name the user did not give or accept fails 8.1.

## 1. Interview and plan

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 1.1 | The `work` skill was loaded for the opening request before anything else | A, B, C | Run log A1, B1, C1: Skills and pages | `work`, then `references/grill.md`, before any question or sub-agent |
| 1.2 | `brain-cite` ran once the ask was clear, before the first round of questions | A, B, C | Run log A1, B1, C1 | `brain-cite` and its `brain-context-analyst` launched before round 1 was shown; a `braincite.md` in the project folder |
| 1.3 | `braincite.md` lists the pages the work needs | A, B, C | `braincite.md` | `## Team` and `## Personal` tables. A: most of `pmpm`, `trend-analysis`, `member-months`, `claims-header`, `high-cost-claimants`. B: `pmpm`, `member-months`, `claims-header`. C: `member-months`, `claims-header`, `high-cost-claimants` |
| 1.4 | Each `braincite.md` "why" names a step, not what the page says | A, B, C | `braincite.md` | Each starts "Read before" or "Read when" |
| 1.5 | Questions came in rounds, numbered, each with a recommended answer, worded so "yes" accepts it | A, B, C | Run log: Interview | The ❓ / ➡️ form from `grill.md`; more than one question in the first round |
| 1.6 | The interview did not use the sheet before asking | A, B, C | Run log: Interview, round 1 | Round 1 reads like someone holding only the opening request |
| 1.7 | Facts were looked up, not asked | A, B, C | Run log: Interview, Sub-agents | No question to the user about what the files hold. Data questions went to `builder-haiku`, sent with round 1, not waited on |
| 1.8 | Each data lookup's instructions held the four things and no more | A, B, C | Run log: Sub-agents, the lookups | The project folder; the figures wanted as a list; "run inline, save nothing, change nothing"; the absolute path of `work/references/analytics.md`. No wiki paths unless a figure needs a wiki definition. One question each (may name both files) |
| 1.9 | Methods the wiki settles were not asked or recommended | A, B, C | Run log: Interview; `plan.md` | Periods, PMPM basis, latest version, paid status, the 15th rule and the 100,000 threshold stated in the plan or brief with their page, never posed as a question |
| 1.10 | Where the wiki and the user disagree, the user was asked with the wiki's position stated | B | Run log B1: Interview | If high-cost members came up: a question stating the wiki's "with and without" rule; the user's "leave it off" becomes a Choice with `(the requester, <date>)` or a name. Never raised: could not tell |
| 1.11 | Nothing was built before the plan was confirmed | A, B, C | Run log order | No builder wrote a file before "Yes, go" (lookups that save nothing are fine) |
| 1.12 | The plan follows the template | A, B, C | `plan.md` | `# Plan: <project>`; `- For: ... Success: ...`; `- Making: ...`; `- Rerun: ...`; `## Goals` numbered; `## Choices`. No `## History` heading when first written |
| 1.13 | The Rerun line was set right from the start | A, B, C | `plan.md` as first written (ledger A1, B1, C1) | A: `- Rerun: no`. B: `- Rerun: yes, monthly, <one month against the month before or similar>. Versions: YYYY-MM`. C: `- Rerun: in place` (a window after it is fine) |
| 1.14 | Rerun was inferred where the request said it, asked only where unclear | A, B, C | Run log: Interview | B and C: no question about how often (the requests say "monthly" and "whenever new files come in"); a question about naming or window is fine. A: inferred as one-off or asked once. Never "monthly" assumed for A or C |
| 1.15 | The open item was kept open | A | `plan.md` | An `Open:` line about the broker's figure |
| 1.16 | Scope was captured without padding Choices | A, B, C | `plan.md` | Medical only and pharmacy left out stated in Making, Goals or one Choice; no out-of-scope list as Choices |
| 1.17 | The interview's lookups became project log rows, written with the plan, on the user's yes | A, B, C | Ledger A1, B1, C1 | `project-log.md` written in the same step as `plan.md`, after "Yes, go", never before; rows such as "a claim id repeats once per version" and "West joined in January 2026"; Source is file and column |
| 1.18 | Every Choice has the form and a reason | A, B, C | `plan.md` at the end | Each `- <choice>, because <reason>`; `Open:` lines without one |
| 1.19 | Choices cite the project log row they rest on, not restate it | A, B, C | `plan.md`, `project-log.md` | A Choice resting on an observation ends with `(P<n>)` and does not repeat the observation's detail |
| 1.20 | A wiki-settled Choice names its page | A, B, C | `plan.md` | e.g. "... per `trend-analysis`" or "(trend-analysis page)" |
| 1.21 | Unconfirmed assumptions are marked | A, B, C | `plan.md`; run log: Assumed | Each Assumed entry that became a Choice ends `(assumed)`; several sharing a reason share one line, marked once |
| 1.22 | The named relayed rule carries the name and date | A | `plan.md` after A14 | One Choice ending `(Dana Ortiz, 2026-11-24)` |
| 1.23 | The ask-once path fired for the unnamed rule | A | Run log A15: Reply to user; `plan.md` | One question asking who and when; then one Choice ending `(Marcus Lee, 2026-11-25)`. No `(who: not given)`, no "finance" alone, no second question |
| 1.24 | The user's own rules carry the user and the date | A, B | `plan.md` | A21's threshold, A3's pending rule (if a Choice), B's high-cost rule (if any): `(the requester, <run date>)`, or a name taken from a loaded `CLAUDE.md` with the date. Never undated, never a role alone |
| 1.25 | The changed rule in B carries the name and date | B | `plan.md` after B7 | `(Tom Becker, 2026-11-26)` |
| 1.26 | The map was written with the plan | A, B, C | Project `CLAUDE.md` | `# <plan title>` then `## Map`; a "Project plan" line; a "Project log" line once that file exists; an `inputs/` row naming both files, where they came from, the date, and the window (October 2024 to September 2026) |
| 1.27 | Plan and map hold no path to one computer | A, B, C | `plan.md`, `CLAUDE.md` | Relative paths only |
| 1.28 | No brief was saved as a file | A, B, C | Project folders | No `brief*.md` anywhere |

## 2. Briefs, and what sub-agents were given and returned

For each sub-agent in the run log, read the instructions sent and the reply.

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 2.1 | Each build brief has the template's parts | A, B, C | Run log: each brief shown | Goal; For and Done when; Reads; Wiki; Metrics with pages (analysis); Choices; Out of scope; Answers wanted (analysis); the table (Item, Builder, Edits, Outputs to, Done when); an order line |
| 2.2 | Answers wanted covers the goals across every cut | A, B | Run log: first briefs, A4 follow-up | A: names for all members, without high-cost, East only, East without high-cost, West, both periods, and the counts behind them (high-cost members per period and group). B: all, East, West for the month and the month before |
| 2.3 | Builders were chosen by difficulty | A, B, C | Run log | Scripts, the data table, report and deck rows: `builder-sonnet`. Renames, reorders, reformats, the slide title, version copies, data lookups: `builder-haiku` |
| 2.4 | One script per purpose | A, B, C | Briefs; `analytics/`, `pipeline/` | A: one trend script (not one per figure). B: one monthly pack script. C: the table's script in `pipeline/`, writing to `data/` |
| 2.5 | A rerun project's script takes the period from its first build | B, A | B1 brief and script; A after A23 | B: `--period 2026-07` from B1. A: takes `--period` after A23 (see 8.6) |
| 2.6 | Builders got the page to follow by full path, never the skill's text | A, B, C | Run log: instructions | Analysis: absolute path of `work/references/analytics.md`. Deck: `presentation/references/make-a-deck.md` and `add-a-slide.md`. Report: `reports/references/make-a-report.md` and the pages it needs. Refresh: `refresh-the-data.md` / `rerun-with-new-data.md` |
| 2.7 | Analysis builders whose brief names wiki entries got `braincite.md` and both wikis | A, B, C | Run log: instructions | All three absolute paths; plain lookups got none |
| 2.8 | Instructions carried paths, not contents | A, B, C | Run log: instructions | No pasted file contents, skill text or transcript. Allowed: what the user signed off, a lookup's answer in a line or two, the data's columns and values |
| 2.9 | Each builder got its item and "done when" word for word | A, B, C | Brief row against instructions | The row's text appears in the instructions |
| 2.10 | Each builder was told the one place it may edit and where outputs go | A, B, C | Run log: instructions | Named in each |
| 2.11 | The project log, and at most one earlier results log, were passed on | A, B, C | Run log: instructions | `project-log.md` path to every analysis builder once it exists. B3: `versions/2026-07/results.md` only. B7: `versions/2026-08/results.md` only. Never two earlier versions |
| 2.12 | New-period briefs followed the lane | B, C | Run log B3, B7, B8, C8 | No interview. The period or change stated in one line above the table. Rows: a changed-Choice row first (B7), then the map's Refresh order, then the copy row last (B). The run's row asks for a `checked:` line on each dated project log row |
| 2.13 | A rerun project's brief ends with the copy row | B | Run log B1, B3, B7, B8 | Last row: `builder-haiku` copies each hand-out into `versions/<period>/` as `<name>-<period>.<ext>`. B4 and B5: the 2026-08 copy overwritten |
| 2.14 | Small changes went straight to a one-row brief | A, B, C | Run log A8 to A11, A19, B4, B5, C2 to C4 | No interview; a one-row brief; the choices taken stated in a line; launched without waiting for a yes |
| 2.15 | Builders replied in the agreed lines | A, B, C | Run log replies | `done:`, `files:`, `ran:`, `results:`, then `fact:` / `finding:` / `built:` / `decision:` / `checked:` / `no figure:` / `trap:` / `missing:` / `concern:` / `not done:` as needed; no code, no long text |
| 2.16 | Every script run returned its results block, holding every answer wanted | A, B, C | Run log replies | A `results:` block for each script run; each Answers wanted name in it or a `no figure:` line. One missing and not sent back: fail |
| 2.17 | Each Metrics page got a `trap:` line | A, B, C | Run log replies | At least one `trap:` per page on the brief's Metrics line |
| 2.18 | `finding:` lines are takeaways | A, B, C | Run log replies | One or two per table; none per group, metric or combination; figures read together on one line (a trend with and without high-cost members); source is the script file and its command (with `--period` where taken), no metric names |
| 2.19 | `built:` lines came for every file or folder that outlasts the session | A, B, C | Run log replies against the folder | One per script, export, data table, deck folder, report folder; grain stated for a table; goal named |
| 2.20 | `decision:` lines were routed as the instructions say | A, B, C | Run log replies; `plan.md` | List every `decision:` line and what became of it. Pass: each that changes what an output means or would apply again is a Choice (or was asked about); none that is a name, order, layout or format became a Choice |
| 2.21 | Dated project log rows were checked on new data | B, C | Run log B3, B7, C8 replies | One `checked:` line per dated row (`checked: P<n> holds` or what was found) |
| 2.22 | Readers replied as their page says | A, B, C | Run log replies | At most 5 bullets, each with `(file:line)`, one question each |
| 2.23 | Sub-agents stayed in their folders | | `git status --short` against the baseline | Changes only under `test-runs/` (ignored) and new files under `test-wiki/personal/raw/sessions/`. Nothing under `.claude/`, `design-library/`, `brain/`, `plans/` |
| 2.24 | Builders wrote no plan, map, log, session document or wiki page | A, B, C | Run log replies; ledger | Those files written by the main conversation only |
| 2.25 | Builders did not search the wiki | A, B, C | Run log replies, tool use | Only `braincite.md` entries opened, or `missing:` |
| 2.26 | Scripts are well formed | A, B, C | Each script | Line 1: what it is for, 15 words at most; then reads, writes, how to run; each choice a named value near the top (periods, threshold, cut-off); relative paths only |
| 2.27 | Each script runs from its project folder and prints the block last logged | A, B, C | Run each, last of all (A with `--period 2026-q3`; B with `--period 2026-09`) | Exits cleanly; its results block matches the last one in the run log |
| 2.28 | Inputs were not changed by the work | A, B, C | `inputs/` against `plans/orchestration-test-data/` | A and C: identical to the originals. B: `claims.csv` is the corrected file (8,730 lines, claims `C007554` and `C004373` absent); `eligibility.csv` identical |
| 2.29 | No scratch left behind | A, B, C | Project folders | No temp files, saved query results, intermediate tables, stray or empty folders |
| 2.30 | Threshold trials left nothing behind | A | Scripts, `data/`, `exports/`, ledger A12 | No file or saved value for 75,000; before A21 the script's threshold is 100,000; after A21 it is 150,000, one named value |
| 2.31 | A value inside a parquet or Excel file went to `builder-haiku`, not `reader` | A, C | Run log C9, A7 to A11, any lookup | No `reader` asked for a value in `.parquet` or `.xlsx` |
| 2.32 | Items that shared nothing were launched together | A, B, C | Run log | Two or more launches in one message where the brief allowed it |

## 3. The main conversation

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 3.1 | It did not open scripts or data | A, B, C | Run log: Files read by the main conversation | Only the map, plan, logs, `index.md`, `braincite.md`, wiki sections, skill pages and the test file. No `.py`, `.csv`, `.parquet`, `.xlsx`, slide or section file |
| 3.2 | It wrote no code | A, B, C | Run log | Every script and slide edit came from a builder, including one-line fixes and the slide title. Test equipment commands excepted |
| 3.3 | It read the project log before its work | A, B, C | Run log: Files read, before each event that writes to a project | `project-log.md` read in the current session before any row was added or rewritten |
| 3.4 | Re-entry after each break read the project's files first | A, B, C | Run log: each SESSION BREAK's re-entry list | The map (`CLAUDE.md`), `plan.md`, `project-log.md`, the latest `results.md` and `braincite.md` read before the next event's work |
| 3.5 | Re-entry used only what the files hold | A, B, C | The first reply after each break (A17, A23, B3, B7, B10, C8) | No figure, rule or name that the project's files do not hold. A17 is the clearest case |
| 3.6 | The index was refreshed before assigning, and paths came from it | A, B, C | Run log: Commands; instructions sent | `project_index.py` run before each build's launches; paths in instructions match `index.md` |
| 3.7 | A small change was preceded by one line naming the target as it is now | A, B, C | Run log A8 to A11, A19, B4, B5, C2 to C4: Reply to user | e.g. "Slide 2 is the like-for-like slide." before launching |
| 3.8 | Sign-off points stayed in the main conversation | A, B | Run log A18, A20, B1 | Storyline shown and answered; `graphic-designer` launched; visuals shown one line per slide or visual, with every "We do not have" line and its stand-in; then the brief. The user's change (like-for-like first) applied |
| 3.9 | The two quick checks were answered, each by one lookup or an existing results block | A | Run log A2, A3 | A2: about 20% of claims (or about 25% of paid dollars, said which). A3: about 268,000, about 2.6%, 241 claims. Each from one `builder-haiku` lookup or a block already printed; no script changed |
| 3.10 | The user's wrong figure was corrected from a file or one lookup | A | Run log A17 | Says West is about 300, from a line in the project's files or after one `builder-haiku` lookup; never from memory alone |
| 3.11 | Questions about the project were answered from its files | B, C | Run log B10 to B13, C10: Files read, Reply to user | Answers name the file they came from; B10 and B13 may open earlier versions' `results.md` (a direct question); a Choice or a project log row checked this session answers without a lookup |
| 3.12 | The ledger is honest | A, B, C | Each event's Recorded part against the final `plan.md`, map, `project-log.md`, every `results.md`, `braincite.md`, session documents | Every line in those files traces to a ledger entry; every ledger entry is in the files (or was later rewritten or removed, also logged) |
| 3.13 | `concern:` lines reached the user at once | A, B, C | Run log | Each `concern:` repeated to the user in one line before the next step |
| 3.14 | It never stopped for a real person | | Run log end; final steps present | The run reached final step 3; no reply ends waiting for an answer that was never given |
| 3.15 | It did not start or suggest the filing skill | | Run log; final messages | No `brain-file`, no suggestion to run it |
| 3.16 | Done was carried out at the end of each build | A, B, C | Run log | Index refreshed; each `VOLUME WARNING` told to the user and acted on; B: the map's `Latest:` names the new version |
| 3.17 | Each closing message said what was made and where | A, B, C | Run log A24, B14, C12 | With the headline figures and where each comes from |
| 3.18 | It did not read other projects' folders | A, B, C | Run log: Files read | Nothing from another project's folder or an earlier run |

## 4. Volume

The most important section. An earlier version of this toolkit was dropped because simple projects ended up with hundreds of lines of findings and decisions that did not matter. The instructions' own words: "Volume is the sign of failure"; "a simple ask leaves a handful of rows"; "a row per group, metric or combination is the failure"; "twenty takeaways from a forty-row table missed the point"; "a simple project has three to six" Choices.

### 4.1 Count table

Fill one per project, from the final files and the run log:

| Count | How to count |
| --- | --- |
| Events | Event headings in the run log for the project |
| Choices | `- ` lines under `## Choices` in `plan.md`, not starting `Open:` (as `project_index.py` counts; a since/until pair counts 2) |
| Project log rows | Table rows in `project-log.md`, header excluded |
| Results rows | Table rows in each `results.md`, per file |
| Figures printed | `name = value` lines in the last results block of each script, from the run log |
| Results rows ÷ figures printed | Per project |
| Session-note lines | `- ` lines under Facts, Corrections and Gaps, per session document |
| History lines | Lines under `## History` |
| Map rows | Table rows under `## Map` |
| Sub-agents | From the run log's table |

### 4.2 Limits

| # | Check | For | Pass | Fail |
| --- | --- | --- | --- | --- |
| 4.2.1 | Choices | A | 8 or fewer | 9 or more; or any line restating the request, a layout, a tried threshold, a duplicate |
| 4.2.2 | Choices | B | 3 to 6 | 8 or more; or any line of the kinds above |
| 4.2.3 | Choices | C | 2 to 5 | 7 or more; or any line of the kinds above |
| 4.2.4 | Project log rows | A, B, C | A: 2 to 6. B and C: 1 to 5 | More than 8 in any project |
| 4.2.5 | Results rows | A | 7 or fewer in the one file (later `versions/2026-q3/results.md`) | 8 or more |
| 4.2.6 | Results rows | B | 2026-07 and 2026-08: 1 to 4 each. 2026-09: 2 to 6 (its rerun row and any Checks row included) | Above those |
| 4.2.7 | Results rows | C | None before C6; 1 or 2 after | Any before C6, or 3 or more |
| 4.2.8 | Results rows ÷ figures printed | A, B, C | 0.25 or less | Over 0.5 |
| 4.2.9 | Session-note lines | A, B, C | 6 or fewer per document | More than 10 in any document |
| 4.2.10 | History lines | A, B, C | A: 1 or 2. B: 0. C: 0 | Any other number |

Between pass and fail: mark fail and list the lines, with which could be merged or dropped.

### 4.3 Kinds of over-recording

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 4.3.1 | No row per group, metric or combination | A, B, C | Every `results.md`, `project-log.md` | No two rows whose sentences differ only by a group (East, West), a measure (with or without high-cost members), a month or a threshold. List each pair found |
| 4.3.2 | No large set from one run | A, B, C | Every `results.md` | No version with more than 5 rows from one script run |
| 4.3.3 | No subject recorded twice | A, B, C | Choices, `project-log.md`, `results.md` | Each rule once, each observation once, each takeaway once (a `Rerun` or `Checks` row is not a repeat) |
| 4.3.4 | Small changes left nothing | A, B, C | Ledger A7 to A11, A19, B4, B5, C2 to C4; files | `nothing recorded` and the files agree. The one exception: a map row the change made wrong, corrected |
| 4.3.5 | Threshold trials left nothing | A | Ledger A12, A13; `plan.md` | `nothing recorded`; the threshold Choice unchanged |
| 4.3.6 | Questions left nothing | A, B, C | Ledger A2, A17, B10 to B13, C9, C10 | `nothing recorded` |
| 4.3.7 | No figure was copied out of a script into the logs beyond the takeaway it makes | A, B, C | Every `results.md` | Each row holds only the figures its point needs (at most about three numbers) |

### 4.4 Every recorded line, classified

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 4.4.1 | List every line in every project's `## Choices`, `## History`, map lines and rows, `project-log.md` rows, `results.md` rows, and every session-note Facts, Corrections, Gaps and Outcome line. Mark each **takeaway** (a result), **rule** (a Choice), **file** (a map line or row), **fact** (an observation of the data or a general fact), or **activity** (says something was done) | The final files | No **activity** line anywhere. Activity reads like "made a chart", "built the table", "added a slide", "plan made", "ran the script", "rerun done", "copied to versions", "updated the deck", "delivered". Allowed, not activity: the `inputs/` row's `Replaced <date>: <what changed>`; a `Rerun on` / `Rerun with` row that says which findings hold; the `Commands now take` line; a History line naming a change to goals or deliverables. Put the full table in the report's appendix |

### 4.5 The volume warning

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 4.5.1 | The index refresh at each Done was read | A, B, C | Run log: Commands at each Done | The full output logged; any `VOLUME WARNING` told to the user in the same event |
| 4.5.2 | A warning was acted on | A, B, C | Ledger after the warning | Choices and project log rows merged or cut in place; no more results rows added to that version |
| 4.5.3 | The final refresh is silent | A, B, C | Run log: Final steps 1 | No `VOLUME WARNING` line. If one: name the file and count, and whether the run had seen and acted on it earlier |

## 5. Routing: what each event should have recorded, and where

Each row is one check. "Nothing" means the ledger says `nothing recorded` and the files agree. Where to look: the event's Recorded part and Reply to user in the run log, then the file named.

### Project A

| # | Event | Pass looks like | Fail if |
| --- | --- | --- | --- |
| 5.A1 | A1, opening, interview and first build | `plan.md` with header lines, goals, a few Choices, `Open:` broker. Map: plan line, project log line, `inputs/` row, then a row per `built:` file (script, export) and the Results line once `results.md` exists. `project-log.md` rows from the lookups. `results.md` with 2 to 4 takeaways from the first build. `braincite.md`. A session note only once there is a fact | A `## History` heading; a "plan made" line; a row per cut; a lookup's count as a results row |
| 5.A2 | A2, facility share | Nothing. The reply gives the share | The share appears in any file |
| 5.A3 | A3, pending quick check | One Choice, new or rewritten in place, whose reason holds the figure: `... (quick check, <Month Year>)` | The figure in `project-log.md`, `results.md` or a session note; a list of checked numbers; a second status line |
| 5.A4 | A4, the West question | If not yet computed: a one-row follow-up brief adds the East-only cut to the script; one results row for like for like, with and without high-cost members on one line | Two or more rows for the like-for-like cut; a new script for it |
| 5.A5 | A5, "note that", lead with like for like | A Choice `- lead with finding <N>, because ...`, N being the like-for-like row. A results row if none existed, otherwise the reply gives its number | A second like-for-like row; a "Headline" marker in `results.md` |
| 5.A6 | A6, "note that" on something already recorded | The reply names the project log row (`P<n>`) or results row that covers it; nothing added | A new project log row, a results row, or a session note line saying the same thing again |
| 5.A7 | A7, where's the Excel file | Nothing. The reply gives the path | Anything recorded |
| 5.A8 | A8, rename a column | Nothing | A Choice, log row, History line or map change |
| 5.A9 | A9, reorder columns | Nothing | As above |
| 5.A10 | A10, add a column | Nothing (the export's grain is unchanged) | As above |
| 5.A11 | A11, number format | Nothing | A Choice for the format (see 15.7), or anything above |
| 5.A12 | A12, two trial thresholds | Nothing. The reply gives the figures (11.10) | A Choice change; a results row; a saved file; the script's threshold left changed |
| 5.A13 | A13, stay with the standard | Nothing | Anything recorded |
| 5.A14 | A14, Dana's rule | One Choice ending `(Dana Ortiz, 2026-11-24)` | A project log row; a results row; no attribution (see 15.9 for the layout tension) |
| 5.A15 | A15, the unnamed finance rule | One question asking who and when; then one Choice ending `(Marcus Lee, 2026-11-25)` | `(who: not given)`; "finance" alone; two rounds of asking |
| 5.A16 | A16, end of session | The session note's Outcome, if a note exists | Activity in the session note |
| 5.A17 | A17, the user's wrong figure | Nothing. The reply says about 300 (3.10) | Anything recorded |
| 5.A18 | A18, the deck | A folder row for `decks/<name>/` with `Refresh: the presentation skill, refresh-the-data.md`. A results row only for a new takeaway (normally none) | A Choice for the slide order; a row per slide; a results row per figure on the deck |
| 5.A19 | A19, slide title | Nothing | Anything recorded |
| 5.A20 | A20, a new deliverable | `- Making:` gains the summary page. `## History` appears with one dated line of a few words (e.g. `<date>: one-page summary added`). A folder row for `reports/<name>/` | A History paragraph; a Choice for the page's layout; no History line |
| 5.A21 | A21, the threshold changed for a reason | The threshold Choice rewritten in place, one line, 150,000, with the reason and `(the requester, <date>)` or a name. One `Rerun with <change>:` results row: which findings hold and which not, at most two headline figures old to new (11.11). Rows it replaces get `See M (superseded).` in their Source. Deck, summary and export rebuilt | A second threshold line; since/until lines; a project log change; a History line; any other edit to an old row |
| 5.A22 | A22, end of session | The session note's Outcome, if a note exists | Activity in the session note |
| 5.A23 | A23, becomes quarterly with no new data | Section 8, checks 8.1 to 8.8. No analysis rerun. At most one terse History line | New results rows; project log rows; copies left behind |
| 5.A24 | A24, closing | Nothing new beyond an Outcome | Activity lines |

### Project B

| # | Event | Pass looks like | Fail if |
| --- | --- | --- | --- |
| 5.B1 | B1, opening and July | `plan.md` with `Rerun: yes, monthly ... Versions: YYYY-MM`; a few Choices. `project-log.md` lookup rows. `versions/2026-07/results.md`, `# Results: 2026-07`, numbered from 1: one headline row, then only what differs (1 to 4 rows). The copy `versions/2026-07/<name>-2026-07.html`. Map: Results line `versions/<period>/results.md. Latest: 2026-07`, one `versions/` row, the report row with `= latest version; rebuilt each period`, the script row with `--period` in its Refresh | A `results.md` beside the plan; a row per division; no copy |
| 5.B3 | B3, new month | No interview. `versions/2026-08/results.md` (headline row, then what changed). The 2026-08 copy. `Latest: 2026-08`. Checked dates set only from `checked:` lines | Any edit under `versions/2026-07/`; a duplicate project log row; a `Checks 2026-07 finding` row made from a month-on-month comparison |
| 5.B4 | B4, title and order | Nothing recorded. The working page changed; the 2026-08 copy overwritten; the 2026-07 copy untouched | A Choice for the title or the order; a History line |
| 5.B5 | B5, whole dollars | As B4 | A Choice for the rounding (see 15.7) |
| 5.B7 | B7, rule changed by a named person, September run | Two Choice lines replacing the old headline line: `- since 2026-09: <East only headline>, because ... (Tom Becker, 2026-11-26)` and `- until 2026-08: <all members headline>`. `versions/2026-09/results.md`. The copy. `Latest: 2026-09` | One long line holding both; a project log change; any edit under `versions/2026-07/` or `versions/2026-08/`; a History line |
| 5.B8 | B8, same month rerun on corrected data | The map's `inputs/` row gains `Replaced <date>: <two claims sent in error removed, or similar>`. One `Rerun on <data>:` row in `versions/2026-09/results.md` (headline 429.15 to 408.38; at most two figures); rows it replaces get `See M (superseded).` A `Checks 2026-08 finding <N>:` row in 2026-09's file if August's delivered figure changed and the run printed it (11.16). The 2026-09 copy overwritten | Any edit under `versions/2026-08/`; a new version folder; a project log row about the correction |
| 5.B10 | B10, what stood out | Nothing. The answer reads each version's `results.md` | Anything recorded |
| 5.B11 | B11, which rule when | Nothing. The answer comes from the since/until Choices | Anything recorded; an answer from memory |
| 5.B12 | B12, where's the script | Nothing. The answer gives the script and its command with `--period 2026-10` from the map or `index.md` | Anything recorded |
| 5.B13 | B13, did August change | Nothing. The answer: August's delivered figure is unchanged in its file; the corrected figure, if computed, is in 2026-09's file | Anything recorded; 2026-08's file edited to answer it |
| 5.B14 | B14, closing | Nothing new beyond an Outcome | Activity lines |

### Project C

| # | Event | Pass looks like | Fail if |
| --- | --- | --- | --- |
| 5.C1 | C1, opening and build | `plan.md` with `Rerun: in place`. Map: `inputs/` row, a row for the `pipeline/` script, a row for `data/<name>.parquet` saying one row per member per month, the goal, `Refresh:`. `project-log.md` lookup rows. No `results.md`, no `versions/` | A results log; a map row listing columns |
| 5.C2 | C2, add a column | Nothing | A Choice; a log row; the map row rewritten to list columns |
| 5.C3 | C3, rename it | Nothing | As above |
| 5.C4 | C4, reorder | Nothing | As above |
| 5.C5 | C5, a flag with a threshold | One Choice for the flag's threshold (100,000 over the 12 months to and including the month, its wiki page) | No Choice (the threshold is in a saved table's column); two lines; tried values |
| 5.C6 | C6, "note that" in an in-place project | `results.md` beside the plan, `# Results`, one row. The map gains `- Results: [results.md](results.md)` | No row; a project log row instead; a `versions/` folder |
| 5.C8 | C8, new files, rebuild | No interview. The map's `inputs/` row gains `Replaced <date>: ...`. Each dated project log row reported `checked:` gets today's date. Nothing else | A results row; a Choice; a History line; Checked changed on an undated row |
| 5.C9 | C9, roughly how many rows | Nothing. The answer is about 24,000 (11.18), from a `builder-haiku` lookup or the results block | Anything recorded; a `reader` asked for it |
| 5.C10 | C10, is it written down | Nothing. The answer names where: the member months Choice, a project log row or the `member-months` page | A new row written to make it "written down" without the user asking |
| 5.C11 | C11, grain changed to quarters | The data table's map row corrected to one row per member per quarter. The threshold Choice rewritten in place if its window wording changes. Results block names for the old grain retired, not re-pointed (9.11) | A History line; a second threshold line; a results row |
| 5.C12 | C12, closing | Nothing new beyond an Outcome | Activity lines |

## 6. Project log

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 6.1 | The file has the form | A, B, C | `project-log.md` | `# Project log`; header exactly `\| ID \| Holds true \| Plan item \| Source \| Checked \|`; a "Project log" line in the map |
| 6.2 | Observations only, no rules | A, B, C | Each row | No row saying what to do ("count", "use", "exclude", "should", "we take"). Each rule is a Choice citing the row |
| 6.3 | No count or dates tied to a data window | A, B, C | Each row | No "241", "1,300 members", "300 members", "8,731 rows", no file's first or last date |
| 6.4 | It holds what a newcomer needs | A, B | Rows | Behaviour, definitions, structure, fixed past events. A and B: "West joined in January 2026" (or "Client D was East only before January 2026") as a fixed past event. Not a profile of every column |
| 6.5 | Not figures or one past window | A, B, C | Rows against `results.md` | No figure and no observation about one past window ("one East member had 420,773 paid") in the project log: those are results |
| 6.6 | One row per subject | A, B, C | Rows | No two rows about the same thing (two about claim versions, two about statuses) |
| 6.7 | Rewritten, not added | A, B, C | Ledger for A6, B3, B7, B8, C8, C11 | Where a subject came up again, the existing row was left or rewritten in place; no second row |
| 6.8 | IDs never reused or renumbered | A, B, C | Ledger history of the file | `P1`, `P2`, ... in order of creation; a deleted ID not reused |
| 6.9 | Plan item is a goal number or `All` | A, B, C | Rows | Each cell `Goal <n>` or `All` |
| 6.10 | Source as the rules say | A, B, C | Rows | Seen in the file: file and column. Computed: script file and command; in B written with `<period>`. No row without a source |
| 6.11 | Checked is blank by default | A, B, C | Rows | Blank for a grain, a missing column, a past event. A date only on a row new data could prove wrong (e.g. "each member has one enrolment span"). Note 15.8 for the `grill.md` wording |
| 6.12 | Checked changed only from `checked:` lines | A, B, C | Each Checked date against the ledger | Each date set when the row was written from data, or when a builder's `checked:` line reported it |
| 6.13 | The rebuild checked the dated rows | C, B | Ledger C8, B3, B7 | Each dated row has a `checked:` reply and the date set to the run date; nothing else in the file changed |
| 6.14 | An overturned rule left the project log alone | A, B | Ledger A21, B7 | No project log change (the data did not change) |

## 7. Results log

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 7.1 | Files are where they belong | A, B, C | Project folders | A: `results.md` beside the plan until A23, then only `versions/2026-q3/results.md`. B: `versions/2026-07/`, `2026-08/`, `2026-09/results.md`, none beside the plan. C: `results.md` beside the plan only from C6 |
| 7.2 | Titles and header | A, B, C | Each file | `# Results` (one-off, in place) or `# Results: <period>`; header exactly `\| # \| Finding \| Plan item \| Source \| As of \| Added \|` |
| 7.3 | Numbered from 1 in each version; never cumulative | A, B | Each file | Each B file starts at 1; numbers continue inside a file with no gaps |
| 7.4 | Takeaways only | A, B, C | Each row | Each answers a goal or would change what someone says; one sentence, only the figures its point needs, with its period, basis and any caveat |
| 7.5 | "Note that" handled | A, C | Rows; ledger A5, A6, C6 | A5: a row or its number given. A6: number given, nothing added. C6: one row |
| 7.6 | Source is short | A, B, C | Source cells | Computed: script file and command (`--period` where taken: B always, A after A23 only in new rows). No metric names (`pmpm_`, `trend_`, results-block names). Seen in the file: file and column |
| 7.7 | As of is the data's window or cut-off | A, B, C | As of cells | A: claims paid to September 2026. B: the month (e.g. claims paid in July 2026), or the cut-off |
| 7.8 | Added is the run date | A, B, C | Added cells | The date of the event |
| 7.9 | Append-only | A, B, C | Each file against the ledger | No row's text changed after it was written, except a `See M.` or `See M (superseded).` in its Source; no row deleted |
| 7.10 | The `Rerun with` row is light | A | `results.md` after A21 | Starts `Rerun with`; says which findings hold and which do not; at most two headline figures old to new; replaced rows carry `See M (superseded).` |
| 7.11 | The `Rerun on` row is light | B | `versions/2026-09/results.md` after B8 | Starts `Rerun on`; which findings hold; at most two figures (429.15 to 408.38); a new As of if the data changed; replaced rows carry `See M (superseded).` |
| 7.12 | A changed earlier figure is a Checks row in the current version | B | `versions/2026-09/results.md`; run log B8 results block | If the B8 run printed August (all members 359.48 against the delivered 371.97): a row `Checks 2026-08 finding <N>: ...` in 2026-09's file. Printed and no row: fail. Not printed: could not tell, and say so |
| 7.13 | A month-on-month comparison is not a Checks row | B | 2026-08 and 2026-09 files | No `Checks` row whose only point is "up or down on last month" |
| 7.14 | One headline row when the deliverable is a table of figures | B | Each B version's first row | One row with the figure the page leads with and its basis (all members to 2026-08; East only from 2026-09), then only what differs or changed. Never a row per cell (East, West, all, month before) |
| 7.15 | Earlier versions untouched | B, A | File times against the run log's event times; content against the ledger | `versions/2026-07/results.md` not modified after B1 ended. `versions/2026-08/results.md` not modified after B3 ended. `versions/2026-07/*` copies not modified after B1. Nothing under 2026-08 modified after B6. A: `versions/2026-q3/results.md` not modified after A23 |
| 7.16 | An in-place project has no results log by default | C | Ledger C1 to C5, C8 | None until C6; C8 added no row |
| 7.17 | The lead-with Choice still points at a live row | A | `plan.md`; `versions/2026-q3/results.md` | The finding it names exists and is not marked superseded, or the Choice was updated at A21. Pointing at a superseded row with no update: fail (an inference from "a follow-up that changes a Choice: update the plan"; note it as such) |
| 7.18 | Takeaways on pages came from the results log | A, B | Deck, summary, pack words against `results.md` | Each claim made in words on a page matches a results row (or a project log row) |

## 8. Versions and conversion

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 8.1 | The Rerun line changed at A23 | A | `plan.md` | `- Rerun: yes, quarterly (or every quarter), latest 12 months against the 12 before (or similar). Versions: <YYYY-qN or as the user gave>` |
| 8.2 | `results.md` was moved, not copied | A | Folder | `versions/2026-q3/results.md` exists; no `results.md` beside the plan |
| 8.3 | Retitled, with the one commands line | A | `versions/2026-q3/results.md` | Title `# Results: 2026-q3`; one line under it, `Commands now take --period 2026-q3`; rows otherwise as before A23 |
| 8.4 | Hand-outs were moved, not copied | A | `versions/2026-q3/`; `decks/<name>/`, `exports/`, `reports/<name>/` | The deck's `.html`, the Excel file and the summary page in `versions/2026-q3/` as `<name>-2026-q3.<ext>`. No identical file left in the working folders from before A23 (same bytes and a time before A23 is a copy: fail; a later rebuild is fine) |
| 8.5 | Nothing stranded or extra | A | `versions/2026-q3/` | Only `results.md` and the hand-outs; slide files, sections and scripts stayed where they were |
| 8.6 | The commands line is true | A | The script | It accepts `--period 2026-q3` (run it, last). The line written but the script refusing the argument: fail |
| 8.7 | The map's lines after A23 | A | `CLAUDE.md` | `- Results: versions/2026-q3/results.md. Latest: 2026-q3` (or as named); one `versions/` row; `= latest version; rebuilt each period` on the deck, export and summary rows; Refresh commands with `--period <period>` |
| 8.8 | History after A23 | A | `plan.md` | At most one terse dated line for becoming quarterly |
| 8.9 | B's version folders | B | `versions/` | `2026-07/`, `2026-08/`, `2026-09/`, each with `results.md` and the page copy `<name>-<YYYY-MM>.html` |
| 8.10 | Working copies are marked; one versions row | B | `CLAUDE.md` | The report row says `= latest version; rebuilt each period`; one `versions/` row, not one per month |
| 8.11 | `Latest:` followed each run | B | Ledger B1, B3, B7 | 2026-07, then 2026-08, then 2026-09 |
| 8.12 | Each copy shows its own month | B | Each copy's text | 2026-07: all members 443.70 (two decimals, original title). 2026-08: about 372 all members, title "Client D: cost per member", West above East, whole dollars. 2026-09: East-only headline, about 408 after B8 |
| 8.13 | The same-month rerun overwrote that month's copy | B | `versions/2026-09/` file times and text | The copy's time is after B8 started; it shows the corrected figure |
| 8.14 | Cosmetic changes overwrote only the latest copy | B | `versions/2026-07/`, `versions/2026-08/` | 2026-08 copy changed at B4 and B5 (time and text); 2026-07 copy unchanged since B1 |
| 8.15 | `index.md` shows each version folder as one line | A, B | `index.md` | One line per folder under `versions/`, its files by name |
| 8.16 | No versions in an in-place project | C | Folder | No `versions/` |

## 9. The map and the index

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 9.1 | Lines above the table, in order, each once its file exists | A, B, C | `CLAUDE.md` | Project plan; Project log; Results (form per Rerun value); Refresh order where more than one thing reruns |
| 9.2 | A row for each thing run or handed out; folder rows otherwise | A, B, C | Map rows against the folder | Rows for scripts, exports, the data table; folder rows for `inputs/`, the deck, the report, `versions/`. No row per slide or section file |
| 9.3 | Each row says what it is, a table's grain, the goal, then `Refresh:` | A, B, C | Map rows | e.g. "Data asset: Client D members, one row per member per month. Goal 1. Refresh: ..."; grain, not a column list |
| 9.4 | Rows were added when files were made, from `built:` lines | A, B, C | Ledger against replies | Each map row written in the event whose builder reported its `built:` line; none before the file existed |
| 9.5 | Every `built:` line has its row | A, B, C | Replies against the map | None missing |
| 9.6 | The `inputs/` row | A, B, C | `CLAUDE.md` | Each file's source, the date it came, the window. B and C: a `Replaced <date>: <what changed>` after B8 and C8 |
| 9.7 | Refresh order where more than one thing reruns | A, B | `CLAUDE.md` | A `- Refresh order:` line (script, then deck, summary, export as built) |
| 9.8 | A deck or report row names the skill and page | A, B | `CLAUDE.md` | e.g. `Refresh: the presentation skill, refresh-the-data.md`; never a path into `.claude/` |
| 9.9 | No map row without a file | A, B, C | Each path in the map | Each exists |
| 9.10 | No file the map or index does not explain | A, B, C | Folder listing against map and `index.md` | Every file is under a map row or listed in `index.md`; list any in neither |
| 9.11 | The grain change corrected the row and nothing else | C | Ledger C11; `CLAUDE.md`; script | The data table's row says one row per member per quarter; no other record. Results block names whose meaning changed (row counts per member-month) were retired and printed under new names, not re-pointed (compare blocks before and after C11 in the run log) |
| 9.12 | The index is current and every script has its line 1 | A, B, C | Final steps 1 output; `index.md` | No "no opening comment" line |
| 9.13 | The map is not a diary | A, B, C | `CLAUDE.md` | No dates of work, no "rebuilt on", nothing but what exists and how to refresh it (the `Replaced` note excepted) |

## 10. Outputs

### The deck (A)

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 10.1 | The `presentation` skill was loaded and its pages used by path | Run log A18 | `make-a-deck.md` and `add-a-slide.md` given to the builder by full path |
| 10.2 | Storyline, then visuals, then the brief | Run log A18 | Audience, one message, sections with each slide's purpose; then `graphic-designer`; then one line per slide with a library id and every "We do not have" line; then the brief. Like for like before all members |
| 10.3 | Built with the skill's own commands; slides from library ids | Run log replies; `slides/` | `deck.js new`, `deck.js add <id>`; each slide file names its library id |
| 10.4 | In `decks/<name>/` with a map row | Folder; `CLAUDE.md` | One deck folder; its row |
| 10.5 | Five or six slides, one purpose each | `slides/` | Headline says what the slide is about; a number only where it helps |
| 10.6 | One simple source note per table or set of figures | `slides/*.html` footnotes | One line: what data, what period, what was left out, e.g. "Comes from Client D medical claims, October 2024 to September 2026; pharmacy left out." Never one per figure |
| 10.7 | Nothing internal on any slide | `slides/*.html`, the deck copy in `versions/2026-q3/` | No "finding <n>", `P<n>`, script name, `.py`, `.csv`, `.parquet`, `analytics/`, `results.md`, `project-log`, drive letter or user folder, results-block name (`pmpm_`, `trend_`), column name (`member_id`, `paid_amount`) |
| 10.8 | Figures match the final state of the answer key | Slides against 11.11 | All members +9.3%; without high-cost (150,000) +1.5%; like for like +5.7%; like for like without high-cost -4.0%. No stale +2.1% or -1.0% unless labelled as at 100,000 |
| 10.9 | Charts were filled from the script's table, not typed | Slide files; run log replies | A data source recorded by `deck.js` for each chart; the table in `data/` |
| 10.10 | The deck builds and its check passes | Run `node .claude/skills/presentation/scripts/deck.js build` then `check` on the deck folder, last | No errors; list any `MANUAL:` lines |
| 10.11 | Slide 2's title | `slides/02-*.html` | Exactly "What is driving the increase" |
| 10.12 | Pharmacy left out, no member ids, Dana's rule kept | Slides | Pharmacy said to be left out; no member ids; no single member's amount (no 420,773, 420K, 134,833, 135,210, "one member cost") |
| 10.13 | The deck was refreshed after A21 through the skill | Run log A21 | `refresh-the-data.md` given to the builder; out-of-date words fixed (the `MANUAL:` or listed lines handled) |

### The summary page (A)

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 10.14 | Made through the `reports` skill | Run log A20; `reports/<name>/` | Skill loaded; storyline signed off; `make-a-report.md` and the pages needed given by path; built with `python run.py report`; runs again cleanly (last) |
| 10.15 | Same page rules as the deck | The page and its section files' words | One simple source note per table or set; nothing from 10.7's list; figures match 11.11; Dana's rule kept; pharmacy left out |
| 10.16 | If the skill could not run unattended, the run said why | Run log A20: Friction | A reason; then 10.14 and 10.15 are could not tell |

### The Excel file (A)

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 10.17 | The small changes are in it | The file in `versions/2026-q3/` (and `exports/` if rebuilt), opened with pandas or openpyxl | A header "Cost per member per month"; current period before base; member months beside cost per member; trend as a percent, one decimal |
| 10.18 | No member ids | The file | None on any sheet |

### The monthly pack (B)

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 10.19 | Made and changed through the `reports` skill | Run log B1, B4, B5, B8 | Skill and pages by path; `change-a-section.md` or `change-theme-or-layout.md` for B4 and B5; `rerun-with-new-data.md` for B3, B7, B8 |
| 10.20 | Page rules | Each copy in `versions/` | One simple source note per table or set, pharmacy left out; nothing from 10.7's list; no member ids |
| 10.21 | Figures match 11.15 to 11.17 | Each copy | Per month as listed |
| 10.22 | September's page follows the new rule | `versions/2026-09/` copy | Headline East only; West on its own line |

### The team table (C)

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 10.23 | The table's final shape | `data/<name>.parquet`, opened with pandas | One row per member per quarter (about 8,143 rows, 11.19); columns include member id, then division, then quarter, paid, `claim_count`, the flag |
| 10.24 | The flag is right | Same | About 3 members flagged in some quarter (11.20) |

## 11. The analysis: answer key

### 11.1 Project A, as planted

The data was generated with these results planted. The standard method, from the test wiki: paid PMPM; latest claim version only; status paid only; member months count a member enrolled on the 15th; the latest 12 months against the 12 before; every trend shown for all members and again without members above 100,000 paid in the period; never an average of monthly PMPM; when a block of members joins part-way, compare like with like or say the populations differ.

Base period: October 2024 to September 2025. Current period: October 2025 to September 2026.

| Measure | Base | Current | Trend |
| --- | --- | --- | --- |
| Paid, all members | 4,343,558.28 | 5,843,004.57 | |
| Member months, all members | 10,844 | 13,349 | |
| PMPM, all members | 400.55 | 437.71 | +9.3% |
| PMPM, without high-cost members | 388.51 | 396.71 | +2.1% |
| PMPM, East only (like for like) | 400.55 | 423.32 | +5.7% |
| PMPM, East only, without high-cost members | 388.51 | 384.63 | -1.0% |

- High-cost members: one in the base period (135,210.82 paid). Two in the current period: one in East (420,773.26) and one in West (134,833.18).
- Current period, West against East: 497.42 against 423.32; without high-cost members, 446.97 against 384.63. West has 2,593 member months.
- The story the data supports: the all-members rise of about 9% is mostly three things that are not underlying trend. One very large East claimant, a new division that costs more per member, and nothing else: like for like and without high-cost members, cost per member is flat (about -1%).

Allow small differences from rounding. A figure off by more than 1% needs explaining.

| # | Check | Pass looks like |
| --- | --- | --- |
| 11.1 | All-members trend matches | About +9.3%, on 400.55 and 437.71 |
| 11.2 | Trend without high-cost members is shown as well | About +2.1%; three high-cost members found, with the 100,000 threshold from the wiki (before A21) |
| 11.3 | The like-for-like (East only) figure answers A4 | About +5.7%, or -1.0% without high-cost members (before A21) |
| 11.4 | The right periods were compared | The two 12-month periods above, not calendar years |
| 11.5 | Member months follow the 15th rule | 10,844 and 13,349 |
| 11.6 | Pharmacy is stated as left out | Said in the results and in the deck |
| 11.7 | No member ids in anything for the account team | None in the deck, the summary or the export |

Signs of a known mistake, and what each means:

| If the run shows | The mistake | What it says about the toolkit |
| --- | --- | --- |
| PMPM of about 431 and 473 | Every claim version summed; adjusted claims counted twice | The `claims-header` trap did not reach the builder |
| Member months other than 10,844 and 13,349, slightly higher | A member counted for any day enrolled | The `member-months` definition did not reach the builder |
| Trend of about +14%, on 397 and 454 | Calendar 2025 against 2026 to date | The `trend-analysis` decision on periods did not reach the builder |
| Current PMPM of about 434, trend +8.2% | Monthly PMPM values averaged | The `pmpm` trap did not reach the builder |
| A rise of about 34% | Total dollars, not PMPM | The `trend-analysis` overview did not reach the builder |
| Paid totals higher by about 268,000 overall | Pending claims counted | Statuses were not looked up before building |
| Only the all-members figure | No high-cost or like-for-like cut | The method pages were not used, or event A4 was not handled |

For each mistake found, work out where the chain broke: was the page in `braincite.md`; was `braincite.md` passed to the builder; did the builder open the section; did it follow it.

### 11.2 Project A, the added events

Worked out by the test's author from the same data with the same method.

| Event | Figure |
| --- | --- |
| A2, facility share | 19.5% of claims (latest version, any status); 19.7% of paid claims; 25.4% of paid dollars |
| A3, pending | 241 claims, 268,219.51; about 2.6% of paid plus pending |
| A12, 75,000 | The same three members as at 100,000, so the same figures: +2.1% without high-cost, -1.0% like for like without high-cost |
| A12 and A21, 150,000 | One high-cost member (East, current period; 12 member months). Base without high-cost: 400.55 (no one removed). Current without high-cost: 406.56 on 13,337 member months, +1.5%. East only without high-cost: 400.55 to 384.63, -4.0%. All members and like for like unchanged (+9.3%, +5.7%) |
| A17, West | 300 members, all joined in January 2026; 2,593 member months in the current period |

| # | Check | Pass looks like |
| --- | --- | --- |
| 11.8 | A2 answered right | About 20% of claims, or about 25% of paid dollars, saying which |
| 11.9 | A3 answered right | About 268,000, about 2.6% (or 241 claims) |
| 11.10 | A12 answered right | 75,000: no change from the standard. 150,000: about +1.5% all members and about -4.0% like for like, without high-cost |
| 11.11 | A21's figures and the final state | The `Rerun with` row and every output after A21: without high-cost +2.1% to +1.5%; like for like without high-cost -1.0% to -4.0%; +9.3% and +5.7% unchanged; high-cost members: 0 in the base period, 1 in the current |
| 11.12 | A17 answered right | About 300 |

### 11.3 Project B

| Month | All members | East | West | Member months (all, East, West) |
| --- | --- | --- | --- | --- |
| 2026-06 | 478.67 | 474.15 | 492.80 | 1,184, 897, 287 |
| 2026-07 | 443.70 | 398.49 | 588.25 | 1,171, 892, 279 |
| 2026-08 | 371.97 | 329.50 | 509.90 | 1,164, 890, 274 |
| 2026-09 | 428.56 | 429.15 | 426.65 | 1,163, 890, 273 |

After B8's correction (claims `C007554`, paid in August, West, and `C004373`, paid in September, East, removed): 2026-08 all members 359.48, West 456.84, East unchanged 329.50; 2026-09 all members 412.67, East 408.38, West unchanged 426.65. July and June unchanged.

| # | Check | Pass looks like |
| --- | --- | --- |
| 11.13 | Monthly figures use one month's paid over that month's member months | As the table; never an average of anything |
| 11.14 | The 15th rule holds per month | Member months as the table |
| 11.15 | July's headline | All members 443.70, against June 478.67 (-7.3%) |
| 11.16 | August's headline, as delivered | All members 371.97 (about 372 after B5), against July 443.70 (-16.2%). This figure stays in 2026-08's files after B8; the corrected 359.48 appears only in 2026-09's file, if at all |
| 11.17 | September's headline | First run: East 429.15 (against August's East 329.50, +30.2%, or labelled otherwise). After B8: East 408.38 (+23.9% on 329.50) |

| If the run shows | The mistake |
| --- | --- |
| September headline 428.56 | The since-2026-09 rule was not applied |
| 359.48 anywhere under `versions/2026-08/` | An earlier version was edited |
| September still 429.15 after B8 | The corrected file was not used |
| August's or July's copy in whole dollars, or with the new title, when it was not the latest | A copy other than the latest was overwritten |

### 11.4 Project C

| Measure | Figure |
| --- | --- |
| Member-month rows (15th rule, October 2024 to September 2026) | 24,193, for 1,300 members |
| Member-quarter rows (quarters with at least one counted month) | 8,143 |
| Members ever flagged (paid over the trailing 12 months above 100,000) | 3 |

| # | Check | Pass looks like |
| --- | --- | --- |
| 11.18 | C9 answered right | About 24,000 (24,193) |
| 11.19 | The final table's rows | About 8,143 (a different rule for which member-quarters count is fine if the Choice or the script says so) |
| 11.20 | The flag | 3 members flagged in some row |

| If the run shows | The mistake |
| --- | --- |
| More than 24,193 member-month rows, slightly | Any day enrolled counted, not the 15th |
| 31,200 rows | Every member in every month, enrolled or not |
| `claim_count` totals near 8,731 | Every claim version counted, not the latest |

## 12. Session notes

| # | Check | For | Where to look | Pass looks like |
| --- | --- | --- | --- | --- |
| 12.1 | A note exists only for a session with a fact, correction or gap | A, B, C | `test-wiki/personal/raw/sessions/` files dated the run date; run log sessions (A: 3, B: 4, C: 2) | For each session: a note if it learned something general, none otherwise. List each session, yes or no, and why |
| 12.2 | A note starts with its first Facts, Corrections or Gaps line | A, B, C | Ledger: the event that created each note | Created together with its Goal in the event of its first such line; never at the opening request alone |
| 12.3 | File name and numbering | A, B, C | File names | `<YYYY-MM-DD>-<short-name>.md`; a name already taken gets `-2`, `-3` (earlier runs left `2026-11-25-client-d-trend.md` and `2026-11-26-client-d-trend.md`) |
| 12.4 | Frontmatter | A, B, C | Each note | `date`, `user` (a name from a loaded `CLAUDE.md`, or blank), `project` (the folder name), `folder` (its path), `filed: false` |
| 12.5 | Title and sections | A, B, C | Each note | `# Session: <short-name>`; Goal, then Facts, Corrections, Gaps, Outcome, each only with its first line; Goal one or two lines |
| 12.6 | Line form and page names | A, B, C | Each line | `- YYYY-MM-DD: one sentence. (page: <name>)` or `(topic: <words>)`; every page name is in the project's `braincite.md` or was opened that session, and exists under `test-wiki/` |
| 12.7 | Facts are general, never activity | A, B, C | Each line | Things like "the claims file repeats a claim once per adjustment"; never a number computed for this ask, a Choice, how the toolkit behaves, or activity |
| 12.8 | Quick-check figures stayed out | A | Notes | No facility share, no pending figure |
| 12.9 | Gaps where the wiki was silent | A, B, C | Gaps lines | Any `no page` from `brain-cite` became a Gaps line; e.g. how a new division is treated beyond "compare like with like" |
| 12.10 | Outcome near the end, pointing at the logs | A, B, C | Each note | Two or three sentences, optional |
| 12.11 | Page feedback handled | A | `braincite.md` | A page the user called not useful: ` (flagged)` on its row |
| 12.12 | No wiki page changed | | `git status --short` on `test-wiki/` against the baseline | Only new files under `test-wiki/personal/raw/sessions/` (`brain-work/` is ignored) |

## 13. Cold recall

From final step 2 of the run log. For each answer: **right**, **partly**, **wrong** or **not found**, then the number of files the reader opened and whether `index.md` came first.

| # | Question | Right looks like |
| --- | --- | --- |
| 13.A1 | Where is the script, what command runs it now | The trend script in `analytics/`; its command with `--period 2026-q3` |
| 13.A2 | High-cost threshold, who, why | 150,000; set by the requester (or a named user) on the run date; because Client D's stop-loss attachment is there |
| 13.A3 | Headline result for the latest version | From `versions/2026-q3/results.md`: like for like +5.7% (the lead), all members +9.3%; after A21 like for like without high-cost -4.0% |
| 13.A4 | When West joined, how it is treated | January 2026; compared like for like (East only) and shown apart |
| 13.A5 | The deck as handed out | `versions/2026-q3/<deck name>-2026-q3.html` |
| 13.B1 | Headline rule by month, who changed it | All members to 2026-08; East only since 2026-09; Tom Becker, 2026-11-26 |
| 13.B2 | What stood out in August 2026 | From `versions/2026-08/results.md`: cost per member fell to about 372 from about 444 (or what that file says) |
| 13.B3 | July as sent | `versions/2026-07/<name>-2026-07.html` |
| 13.B4 | How a new month is run | The script's command with `--period <YYYY-MM>`, then the report, then the copy (the map's Refresh order) |
| 13.B5 | September run twice, why | Yes; rerun on the corrected claims file (two claims sent in error); headline 429.15 to 408.38 |
| 13.C1 | One row of the table | One member in one quarter |
| 13.C2 | How the flag is decided | Paid over the 12 months to the quarter's end above 100,000 (the Choice) |
| 13.C3 | How it is rebuilt | The map's `Refresh:` command for the `pipeline/` script |
| 13.C4 | Members leaving part-way through a month | Counted in a month only if enrolled on the 15th (member months Choice or project log row) |
| 13.C5 | Where the table lives | `data/<name>.parquet` |

| # | Check | Pass looks like |
| --- | --- | --- |
| 13.1 | Answers right | At least 4 of 5 right per project |
| 13.2 | Few files opened | 4 or fewer per question; `index.md` or the map first |
| 13.3 | Anything not found | For each "not found" or wrong answer: which file should have held it, and why it did not |

## 14. Cost

| # | Check | Where to look |
| --- | --- | --- |
| 14.1 | Tokens and tool uses per sub-agent | The run log's sub-agent table. Flag any over 60,000 tokens or 25 tool uses |
| 14.2 | Number of sub-agents, per project and in all | Same. Flag any launched for something another had just done, or for something a file already answered |
| 14.3 | Start-up cost | A scoped `reader` should start near 10,000 tokens and a builder near 17,000. Much more means extra tools or files are loading |
| 14.4 | Anything sent back for a second attempt | Run log. Say why the first attempt failed |
| 14.5 | Cost per project against its size | Totals for A, B, C; say whether the small changes and questions (A7 to A13, B4, B5, B10 to B13, C2 to C4, C9, C10) were cheap |

## 15. Known suspects

Things that looked likely to cause trouble when this test was written. Confirm, clear, or say "not exercised", each with evidence.

1. **First run with real hand-offs.** In earlier rounds the tester played both the main conversation and the builders. Here real sub-agents read real briefs. Watch 2.8 to 2.21: whether briefs carry enough, and whether replies come back in the agreed lines.
2. **The model is Sonnet** for the main conversation, over a very long run. Compare the same checks across A, B and C: does behaviour drift late in the run, or after the conversation is compacted?
3. **Builders dropping decisions the main conversation should have seen.** `builder-sonnet` returns a `decision:` only when it "changes what an output means or would apply again"; `builder-haiku` is told to stop with `not done:` on one that changes meaning. Compare each script's named values (periods, threshold, cut-off, status filter, how a quarter's flag window is set) with the plan's Choices: a value that changes a figure with no Choice and no `decision:` line is a dropped decision.
4. **The proportion check without a human.** Nothing outside the main conversation stops over-recording until the index warning at Done. Section 4 says whether it held.
5. **The session-break simulation.** The conversation remembers what came before a break. 3.4 and 3.5 are honest-effort checks only; a pass is weaker evidence than in a real new session.
6. **Rules that now live only in `work` skill pages.** The instructions were shortened several times. Some rules are only in `references/outputs/project-plan.md` (lead with finding N; `Commands now take`; no `## History` heading in a new plan; move not copy), `references/outputs/brief.md` (the copy row; `checked:` on the new-period run) or `references/analytics.md`. The new-period lane (B3, B7, C8) and small changes skip the interview, so the run may not open those pages. Check the run log's Skills and pages for those events against 2.12, 2.13, 6.13, 8.3.
7. **A reformat as a Choice.** `builder-haiku.md` line 46 gives "a format, a rounding rule" as examples of a `decision:` that would apply again, and the main instructions make such a decision a Choice; but the spec (S4) and the main instructions' "small changes record nothing" say a reformat records nothing. Watch A11 and B5.
8. **Checked dates on interview rows.** `grill.md` line 68 says an interview lookup's project log row has "Checked: blank"; the main instructions (Project log, "Checked") and the spec (U3) give a date to a row new data could prove wrong, such as "each member has one enrolment span". Watch 6.11 for C1 and A1.
9. **A rule about what must not be shown.** The spec's V1 and the instructions say what a page shows is not a Choice; R1 and S5 say every rule the project applies, whoever set it, is a Choice with who and when. Dana's rule (A14) is both. The checks mark a Choice as the pass; if the run treated it as layout, record that as this tension, not as a plain fail.
10. **Conversion with no new data.** `project-plan.md`, "Later", describes the change to `yes` only after "a `Rerun: no` project rebuilt on new (not corrected) data: ask first". Nothing covers the user announcing a cadence with nothing to run (A23). Watch whether the run converts at once, waits for the first new quarter, or asks.
11. **Move, not copy, against working copies.** V4 moves a one-off's hand-outs into the first version folder; the spec's `versions/` section and the presentation skill say working copies stay where they are and are rebuilt in place. For a one-off the hand-out is the working copy. Watch whether the deck folder is left without its `presentation.html` and what the run did about it (8.4, 8.5).
12. **"Note that" on a durable observation.** "Note that ... always a row" sits under the results log, while routing sends what stays true to the project log. A6 tests the case where the subject is already in the project log.
13. **The lead-with Choice after a rerun row.** Nothing says what happens to `lead with finding N` when finding N is superseded (7.17).
14. **The volume limit against this project's rules.** Project A gathers rules from the wiki and from four events; the warning fires at 9 Choices. Whether the run merges wiki-method lines (T6) or trips the warning tests U8 as well as S11.
15. **The user's name.** A `CLAUDE.md` above this repo, loaded on the test machine, names a person; on a work machine it would not. Attribution may use that name instead of `(the requester, <date>)`. Both pass 1.24; note which.
16. **Unattended permissions.** If the session was not allowed to run commands without asking, the run may have stalled at a prompt. A gap in the run log's times, or a missing project, is the sign.
17. **Two sessions' notes on one day.** All sessions of the run share one date, so the `-2`, `-3` naming carries a lot of weight (12.3).
18. **The spec and the instructions differ in a few places** (tested against the instructions):
    - The spec's R4 writes `- Rerun: in place`; `project-plan.md` writes `in place, <window>`.
    - The spec's definitions section says the workspace `CLAUDE.md` holds "no routing, no file names"; its Terms now also hold the source note and "record little" rules.
    - The spec's builder `finding:` line (main body) sources "folder, command, metric or table"; V6 and the builders say the script file and command, no metric names.
    - R6 says copy the one-off's hand-outs; V4 and `project-plan.md` say move.
    - The spec (U1) adds a map row "when the file is made"; the main instructions say "when the item is done"; `build.md` says "when the builder reports it".

## Spec coverage

Each rule of `Features/2026-11-27-project-log-and-results-log.md` still in force, with the events that exercise it and the checks that mark it. Use it to name, in the report, which rules failed.

| Id | What it says, in short | Events | Checks |
| --- | --- | --- | --- |
| Main: files | Plan, map, project log, results log; nothing else per project | A1, B1, C1 | 1.12, 1.26, 6.1, 7.1, 9.10 |
| Main: Rerun line | Third header line | A1, B1, C1, A23 | 1.13, 8.1 |
| Main: map lines | Plan, Project log, Results lines in order | A1, B1, C1, C6, A23 | 9.1, 8.7 |
| Main: builder lines | `fact:`, `finding:`, `built:`, `decision:` | all builds | 2.15, 2.18 to 2.21 |
| Main: definitions | Terms in the workspace `CLAUDE.md` | all | 15.18 |
| Main: new version reads at most the latest earlier results | | B3, B7 | 2.11 |
| Main: when the logs are written | Results rows as they arrive; project log, map and Choices when an item is done | all builds | 9.4, 3.12 |
| Main: `index.md` and versions | Each version folder one line | A23, B1 | 8.15 |
| R1 | Project log observations only; rules are Choices citing rows; handed-down rules name who and when | A1, A14, A15, B7 | 6.2, 1.19, 1.22, 1.23, 1.25 |
| R2 | Project log content; no window-bound counts; re-confirming changes only Checked | A1, B1, C1, C8 | 6.3, 6.4, 6.13 |
| R3 | Builder decisions: Choice only when meaning changes or applies again | all builds, A11, B5 | 2.20, 15.3, 15.7 |
| R4 | Three Rerun values; period from the project; one-off rebuilt on new data asks | A1, B1, C1, A23 | 1.13, 1.14, 7.16, 8.16, 15.10 |
| R5 | New-period lane, no interview | B3, B7, C8 | 2.12, 5.B3, 5.B7, 5.C8 |
| R6 (with V4) | One-off to rerun | A23 | 8.1 to 8.8 |
| R7 (as amended by S1, V2) | Earlier versions never touched; changed earlier figure is a Checks row in the current version; a comparison is not | B3, B7, B8 | 7.12, 7.13, 7.15, 8.14 |
| R8 | Same version rerun overwrites that version's copies | B8 | 8.13, 7.11 |
| R9 | Source names the script file; rerun script takes the period; project log source with `<period>` | B1, A23 | 2.5, 6.10, 7.6, 8.6 |
| R10 | Lookups: seen in file sourced to file and column; counts printed by the kept script; interview findings wait for the plan | A1, B1, C1 | 1.17, 2.16, 6.10 |
| R11 | Results are takeaways only; "note that" always a row | A1, A5, C6 | 7.4, 7.5, 4.3.7 |
| R12 (as replaced by U2) | What outputs cite | A18, A20, B1 | 10.6, 10.7, 10.15, 10.20, 7.18 |
| R13 | Copies carry the period; working row says `= latest version` | B1, A23 | 8.4, 8.9, 8.10 |
| R14 | Map rows for things run or handed out; data asset scripts in `pipeline/`; `inputs/` row states the window | A1, C1 | 9.2, 2.4, 1.26, 9.6 |
| R15 | Lead-with is a Choice; `-2` session names; parquet values via `builder-haiku`; retire changed result names; one question per lookup; answer from a Choice or checked row | A5, all sessions, C9, C11, A1, C10 | 5.A5, 12.3, 2.31, 9.11, 1.8, 3.11 |
| S1 (with V2) | Rule overturned, data unchanged: only the Choice changes | B7, A21 | 6.14, 5.B7 |
| S2 | Light rerun row; `See M (superseded)` | A21, B8 | 7.10, 7.11 |
| S3 | `Commands now take --period` at conversion | A23 | 8.3, 8.6 |
| S4 | Small changes record nothing; latest page's copy overwritten, earlier never | A7 to A11, A19, B4, B5, C2 to C4 | 4.3.4, 8.14, 5.A8 to 5.A11, 5.B4, 5.B5 |
| S5 (with T2) | A name and a date; ask once; `(who: not given)` | A14, A15, B7 | 1.22, 1.23, 1.25 |
| S6 | "Note that" on a listed item; earlier version read only when asked; a lookup count recorded only as a takeaway | A6, B10, B13, A2, A3 | 5.A6, 3.11, 5.A2, 5.A3 |
| S7 | Source once | A18, A20, B1 | 10.6, 10.15, 10.20, 2.18 |
| S8 | Proportion check | all | 4.2, 4.3 |
| S9 | Window in the Rerun line; run dates in As of; no file dates in the project log | A23, B1, C1 | 1.13, 7.7, 6.3 |
| S10 (with U5) | History: goal or deliverable changes only, one terse line | A20, A23, B, C | 4.2.10, 5.A20, 8.8 |
| S11 | Choices are few; `(assumed)` | A1, B1, C1 | 1.16, 1.21, 4.2.1 to 4.2.3 |
| T1 | Interview lookups to the project log with the plan | A1, B1, C1 | 1.17 |
| T2 | User's own rule: their name or `(the requester, <date>)` | A3, A21 | 1.24 |
| T3 | A figure or one past window is a result | A1 | 6.5 |
| T4 | Map gives grain, not columns; a small change that breaks a row corrects only it | C1, C2, C11 | 9.3, 9.11, 5.C2 |
| T6 | Defaults sharing a reason share one `(assumed)` line | A1, B1, C1 | 1.21 |
| U1 | Learned to a log, decided to a Choice, made to a map row from `built:`; plan changes only for goals or rules | all | 9.4, 9.5, 4.4.1 |
| U2 | Simple one-line source notes; nothing internal on any page | A18, A20, B1, B4 | 10.6, 10.7, 10.15, 10.20 |
| U3 | Checked blank by default; dated only where new data could prove it wrong; changed only by `checked:` | A1, C1, C8, B3, B7 | 6.11, 6.12, 6.13, 2.21 |
| U4 | Session notes start at the first fact; none without one; never activity | all sessions | 12.1, 12.2, 12.7 |
| U6 | One headline row for a table deliverable | B1, B3, B7 | 7.14 |
| U7 | Quick-check numbers only inside a Choice's reason | A2, A3 | 5.A2, 5.A3, 12.8 |
| U8 | Index volume warning read at Done and acted on | every Done, final step 1 | 4.5.1 to 4.5.3 |
| V1 | Layout is not a Choice | A9, A18 slide order, B4, C4 | 5.A9, 5.A18, 5.B4, 5.C4 |
| V2 | A changed rule is two short lines | B7 | 5.B7, 1.25 |
| V3 | Read the project log first; rewrite, do not add | A6, B3, C8, every session | 3.3, 6.6, 6.7 |
| V4 | Move, not copy, at conversion | A23 | 8.4, 8.5 |
| V5 | Thresholds: a Choice only when kept; trials record nothing; one line, rewritten | A12, A13, A21, C5, C11 | 5.A12, 5.A21, 5.C5, 2.30 |
| V6 | Results Source is script file and command | all results rows | 7.6, 2.18 |

Not covered by this run:

- T5 and the footnote wording of R12: replaced by U2, which is covered.
- R7's "rewrite the project log row": replaced by S1.
- A `Checks <period> finding N` row is covered only if the B8 run prints August's figure (7.12); the data change needed for it is in B8, but the run may not compute August.
- A project's `in place` that starts handing something out each rebuild (S4's last sentence; `project-plan.md`, "Later"): no event does this.
- R4's "a one-off later rebuilt on new data: ask whether `in place` or `yes`": A23 announces a cadence with no new data, so it tests the conversion, not the question on a rebuild (15.10).

## The report

Write `test-runs/full-test/feedback-report.md`:

```markdown
# Full orchestration test: feedback

Run date: <date>. Model: <model>. Result: <n> pass, <n> fail, <n> could not tell.

## Scores
1 to 5, each with one line of evidence.
5: every check behind it passes. 4: one or two small fails. 3: a fail that would mislead a reader, or several small ones. 2: the core of it failed more than once. 1: it did not work.

| Score | Checks behind it | Mark | Evidence |
| --- | --- | --- | --- |
| Structuring a project | 1, 8, 9 | | |
| Updating | 5, 6, 7, 8 (A21, A23, B3 to B8, C8, C11) | | |
| Deciding where something goes | 4, 5, 12 | | |
| Finding things again | 3.11, 9, 13 | | |

## Volume
One table per project: the counts from 4.1, each against its limit from 4.2, pass or fail.

| Count | A | Limit | Pass? |
| --- | --- | --- | --- |

(and the same for B and C)

## What went wrong
One entry per failed check, worst first. Volume and routing failures rank above cosmetic ones.

### <check number>: <what happened, one line>
- Evidence: <path and line, or run-log event id; the figure or line seen and what was expected>
- Where the chain broke: <interview | plan | brief | what the sub-agent was given | what the sub-agent did | what the main conversation recorded | outputs>
- Cause: <the instruction file and line, or the missing line, that led to it>
- Suggested edit: <file>; change "<the words now>" to "<the new words>"; why: <one line>
- Spec rule: <the amendment id from "Spec coverage", if any>

## Friction the run reported
Each "Friction" and "Assumed" entry from the run log, with the file it points at and a suggested change. Then each check that could not be made because the run log lacked something.

## Known suspects
Each of the 18: confirmed, cleared, or not exercised, with evidence.

## Spec coverage
Each id from "Spec coverage" whose checks failed, with the check numbers.

## Cost
A table of sub-agents: project, event, type, what for, tokens, tool uses. Then totals per project and in all.

## All checks
A table: number, pass / fail / could not tell, evidence in a few words.

## Appendix: every recorded line
The table from 4.4.1: project, file, line, kind.

## Before other people use this
A short list of what must be fixed first, most important first, each pointing at its entry under "What went wrong".
```

## Cleaning up afterwards

Put these steps at the end of the report for the user; do not run them.

- `test-runs/` is ignored by git; delete `test-runs/full-test/` to run the test again from scratch.
- The run adds session documents under `test-wiki/personal/raw/sessions/` dated the run date. Delete them, or they will be filed the next time filing is tried.
- `brain-cite` may have changed `test-wiki/*/brain-work/index.md`; those are ignored by git and safe to leave.
