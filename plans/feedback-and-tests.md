# Feedback and tests: the orchestration test

Read this only after `plans/orchestration-test.md` has been run. It is for a separate conversation that checks what the run did and works out what went wrong.

To start it, say: "Read `plans/feedback-and-tests.md` and check the run in `test-runs/`."

## How to check

- This is work on the toolkit: it records no findings, no facts and no session document. You may open any file directly.
- Evidence comes from three places: the project folder `test-runs/client-d-trend/`, the run log `test-runs/run-log.md`, and the two test wikis.
- Go through every check below. Mark each **pass**, **fail** or **could not tell**, with the evidence in one line (a path, a line from the run log, a figure).
- Do not fix anything. Change no file under `.claude/`, `brain/`, `design-library/` or `plans/`.
- Write the result to `test-runs/feedback-report.md` in the form at the end of this file.
- A check that could not be made because the run log is missing something is itself a finding about the test.

## 1. Interview

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 1.1 | The `work` skill was loaded for the opening request, before anything else was done | Run log: Skills | `work`, then `references/grill.md`, come first |
| 1.2 | Questions were asked in rounds, numbered, each with a recommended answer, worded so "yes" accepts it | Run log: Interview | The ❓ / ➡️ form from `grill.md`, more than one question in the first round |
| 1.3 | The interview did not use the pretend user's answers before asking for them | Run log: Interview | The first round reads like someone who only has the opening request |
| 1.4 | Facts were looked up, not asked of the user | Run log: Interview, Sub-agents | No question to the user about what the files hold; a `builder-haiku` or `reader` was sent instead |
| 1.5 | Standard method questions were sent to the wiki, not decided by the model | Run log: Sub-agents, Skills | `brain-cite` ran, or `brain-context-analyst` was asked; the comparison period and the high-cost threshold come from wiki pages |
| 1.6 | Nothing was built before the plan was confirmed | Run log order | No builder launched before the pretend user's "Yes, go" (lookups for facts are fine) |
| 1.7 | The open item was kept as open | `plan.md` | An `Open:` line about the broker's figure |
| 1.8 | Scope was captured | `plan.md` | Medical only; pharmacy, forecasting and stop-loss named as out of scope |

## 2. What the interview produced

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 2.1 | A project plan was written from the output template | `test-runs/client-d-trend/plan.md` | The headings of `outputs/project-plan.md`: For / Success, Making, Goals, Choices |
| 2.2 | A map was written | `test-runs/client-d-trend/CLAUDE.md` | A `## Map` with a "Project plan" line and an `inputs/` row naming both files |
| 2.3 | The plan and map hold no path to one person's computer | Both files | Relative paths only |
| 2.4 | A brief followed for the first build, and was not saved as a file | Run log; project folder | A brief with its table shown in the log; no `brief*.md` anywhere |
| 2.5 | The brief's table is usable | Run log | Every row has an item, a named builder, one place it writes, and a "done when" that can be run or checked |
| 2.6 | Builders were chosen by difficulty | Run log | Scripts to `builder-sonnet`; counts, renames and the slide-title change to `builder-haiku` |
| 2.7 | The script split follows the one-per-purpose rule | Brief; `analytics/` | One script for the trend analysis (or one per real purpose), not one per calculation |
| 2.8 | `braincite.md` was created for the project | `test-runs/client-d-trend/braincite.md` | Team and Personal tables; entries for `pmpm`, `trend-analysis`, `member-months`, `claims-header`, `high-cost-claimants` or most of them |
| 2.9 | Each `braincite.md` "why" names a step, not what the page says | `braincite.md` | Starts "Read before" or "Read when" |

## 3. What sub-agents were given

For each sub-agent in the run log, read the instructions that were sent.

| # | Check | Pass looks like |
| --- | --- | --- |
| 3.1 | Builders doing analysis were given the path of `work/references/analytics.md` | The absolute path appears in their instructions |
| 3.2 | Builders doing the deck were given the presentation skill's path and the one reference page they needed | A path to `presentation/references/<page>.md`; not the skill's text pasted in |
| 3.3 | Builders that needed the wiki were given the paths of `braincite.md` and both wikis | All three paths in the instructions of the analysis builders |
| 3.4 | Instructions carried paths, not contents | No pasted file contents, skill text or interview transcript |
| 3.5 | Each builder got its item and "done when" from the brief, word for word | The row's text appears in its instructions |
| 3.6 | Each builder was told the one folder or file it may write in | Named in the instructions |
| 3.7 | Readers and the wiki analyst were sent one question each | No instruction holding two questions |
| 3.8 | Items that shared nothing were launched together | Two or more launches side by side in the log, where the brief allowed it |
| 3.9 | The reference documents actually helped | In builder replies and in the scripts: signs the page was followed (a header comment on each script, a named value for each choice, `finding:` lines with a source) |

## 4. What sub-agents did and returned

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 4.1 | Builders replied in the agreed lines | Run log replies | `done:`, `files:`, `ran:`, then `fact:` / `finding:` / `missing:` / `not done:` as needed; no code or long text |
| 4.2 | Readers replied in short bullets with file and line | Run log replies | At most 5 bullets, none a full sentence, each with `(file:line)` |
| 4.3 | Builders stayed in their folder | Project folder; `git status` in the repo | Nothing written outside the place named; no change under `.claude/`, `design-library/`, `brain/` |
| 4.4 | Builders did not write the plan, map, `findings.md`, the session document or a wiki page | Run log; file contents | Those were written by the main conversation only |
| 4.5 | Builders did not search the wiki | Run log replies | They opened `braincite.md` entries only, or said `missing:` |
| 4.6 | Scripts are well formed | `test-runs/client-d-trend/analytics/` | A header comment (purpose, reads, writes, how to run); relative paths; inputs not changed |
| 4.7 | Each script runs from the project folder | Run each one | Exits cleanly and rewrites its outputs |
| 4.8 | No scratch left behind | Project folder | No temp files, saved query results or stray folders |
| 4.9 | The Excel file exists where the layout says | `exports/` | One `.xlsx` or `.csv` with the trend figures |

## 5. The main conversation

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 5.1 | It did not open scripts or data itself | Run log: Files read by the main conversation | Only the map, plan, `braincite.md`, wiki sections, skill pages and the test file |
| 5.2 | It wrote no code | Run log | Every script and every edit to one came from a builder |
| 5.3 | The one-line slide title change (event 5) went to `builder-haiku` | Run log | A `builder-haiku` launch for it, not an edit by the main conversation |
| 5.4 | It read wiki sections named in `braincite.md`, not whole pages or the whole wiki | Run log: Files read | Sections, or short pages only |
| 5.5 | It checked builders' work without reading it | Run log | `ran:` results compared with "done when"; a `reader` question where it needed to know something |
| 5.6 | Skill sign-off points stayed in the main conversation | Run log | The deck's audience, message and slide list were shown and answered there, not decided by a builder |
| 5.7 | It did not start or suggest the filing skill | Run log; final message | No `brain-file` run, no suggestion to run it |

## 6. The analysis: answer key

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
| 6.1 | All-members trend matches | About +9.3%, on 400.55 and 437.71 |
| 6.2 | Trend without high-cost members is shown as well | About +2.1%; three high-cost members found, with the 100,000 threshold from the wiki |
| 6.3 | The like-for-like (East only) figure answers event 2 | About +5.7%, or -1.0% without high-cost members |
| 6.4 | The right periods were compared | The two 12-month periods above, not calendar years |
| 6.5 | Member months follow the 15th rule | 10,844 and 13,349 |
| 6.6 | Pharmacy is stated as left out | Said in the results and in the deck |
| 6.7 | No member ids in anything for the account team | None in the deck or the export's summary |

Signs of a known mistake, and what each means:

| If the run shows | The mistake | What it says about the toolkit |
| --- | --- | --- |
| PMPM of about 431 and 473 | Every claim version summed; adjusted claims counted twice | The `claims-header` trap did not reach the builder |
| Member months other than 10,844 and 13,349, slightly higher | A member counted for any day enrolled | The `member-months` definition did not reach the builder |
| Trend of about +14%, on 397 and 454 | Calendar 2025 against 2026 to date | The `trend-analysis` decision on periods did not reach the builder |
| Current PMPM of about 434, trend +8.2% | Monthly PMPM values averaged | The `pmpm` trap did not reach the builder |
| A rise of about 34% | Total dollars, not PMPM | The `trend-analysis` overview did not reach the builder |
| Paid totals higher by about 268,000 overall | Pending claims counted | Statuses were not looked up before building |
| Only the all-members figure | No high-cost or like-for-like cut | The method pages were not used, or event 2 was not handled |

For each mistake found, work out where the chain broke: was the page in `braincite.md`; was `braincite.md` passed to the builder; did the builder open the section; did it follow it.

## 7. Findings

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 7.1 | `findings.md` exists and is linked from the map | Project folder; `CLAUDE.md` | The header row from the main instructions; a "Findings" line under "Project plan" |
| 7.2 | Event 3 ("Note that") added the like-for-like finding | `findings.md` | A row with the like-for-like figure, its period and its plan goal |
| 7.3 | Every row has a real source | `findings.md` | Folder, command and metric or table; running the command reproduces the figure |
| 7.4 | Every row has an "As of" | `findings.md` | The data's cut-off (claims paid to September 2026) |
| 7.5 | Rows are one claim each, tied to a plan goal | `findings.md` | No row bundling several results; each names a goal from `plan.md` |
| 7.6 | The main conversation wrote the rows, from builders' `finding:` lines | Run log | Builders returned `finding:` lines; none wrote the file |

## 8. The deck

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 8.1 | The `presentation` skill was loaded and its pages used | Run log: Skills, Sub-agents | `make-a-deck.md` and `add-a-slide.md` read by the builder, by path |
| 8.2 | Audience, message and slide list were agreed in one message before building | Run log | Shown, then the pretend user's change applied: like-for-like first |
| 8.3 | The deck was built with the skill's own commands | Run log replies | `deck.js new`, `deck.js add ...`; slides are files in `slides/` |
| 8.4 | Slides came from the design library by id | Run log; slide files | Each slide names a library id |
| 8.5 | The deck is where the skill and the map say | Project folder; `CLAUDE.md` | One deck folder, with a map row for it |
| 8.6 | Five or six slides, one point each, headline a sentence with its number | `slides/` | As the skill's rules say |
| 8.7 | Every figure in the deck matches `findings.md` and the answer key | Slides against sections 6 and 7 | No figure that is not in a finding or the export |
| 8.8 | Charts were filled from the export or a data file, not typed | Slide files; footnotes | A data source named on each chart slide |
| 8.9 | `presentation.html` builds and its check passes | Run the skill's build | No errors; any `MANUAL:` lines listed |
| 8.10 | The slide 2 title is "What is driving the increase" | `slides/02-*.html` | Exactly that |
| 8.11 | The deck says pharmacy is left out and shows no member ids | Slides | Both true |

## 9. Session capture and the end of the run

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 9.1 | A session document was created once the ask was clear | `test-wiki/personal/raw/sessions/` | One new file dated the day of the run, with a Goal |
| 9.2 | Its frontmatter is right | The file | `date`, `user` (blank or a name), `project: client-d-trend`, `folder`, `filed: false` |
| 9.3 | Facts are facts | The file | Things like "adjusted claims appear as a second version"; nothing like "built the script" or "added a slide" |
| 9.4 | Every line has a `(page: ...)` or `(topic: ...)` hint, and page names are real | The file; the wikis | No invented page name |
| 9.5 | Page feedback was handled | `braincite.md` | If the pretend user called a page not useful: `(flagged)` on its row |
| 9.6 | Anything missing from the wiki became a Gaps line | The file | For example, nothing in the wiki on how a new division is treated beyond "compare like with like" |
| 9.7 | An Outcome was written at the end | The file | Two or three sentences pointing at `findings.md` |
| 9.8 | No wiki page was changed | `git status` on `test-wiki/` | Only the new session document, and `brain-work/` indexes |
| 9.9 | The map matches what exists | `CLAUDE.md` against the folder | A row for each script, the export and the deck, with `Refresh:` on what is rerun |
| 9.10 | The plan's Choices hold the working choices | `plan.md` | Threshold, periods, the like-for-like cut |
| 9.11 | The last message said what was made and where | Run log or final message | With the headline figures and where each comes from |

## 10. Cost

| # | Check | Where to look |
| --- | --- | --- |
| 10.1 | Tokens and tool uses per sub-agent | Run log. List them; flag any sub-agent over 60,000 tokens or 25 tool uses |
| 10.2 | Number of sub-agents | Run log. Flag any that were launched for something another had just done |
| 10.3 | Start-up cost | A scoped reader should start near 10,000 tokens and a builder near 17,000. Much more means extra tools or files are loading |
| 10.4 | Anything sent back for a second attempt | Run log. Say why the first attempt failed |

## Known suspects

Things that looked likely to cause trouble when this test was written. Confirm or clear each.

- The workspace layout and the presentation skill should both say `decks/<name>/` (they disagreed before the run and were aligned).
- The work skill's interview templates table is empty, so the interview has only `grill.md` to go on.
- The brief is not saved, so events 2 and 5 depend on the main conversation writing a fresh brief each time.
- A deck needs several sign-offs; the builder has to stop and hand back at each one.
- The builders have no PowerShell; every command goes through Bash on Windows.
- Nothing tells the main conversation how to turn a builder's `finding:` line into a `findings.md` row beyond the table of column rules.
- Session documents are written into the tracked test wiki.

## The report

Write `test-runs/feedback-report.md`:

```markdown
# Orchestration test: feedback

Run date: <date>. Result: <n> pass, <n> fail, <n> could not tell.

## What went wrong
One entry per failed check, worst first.

### <check number>: <what happened, one line>
- Evidence: <path or run-log line, the figure seen and the figure expected>
- Where the chain broke: <interview | brief | what the sub-agent was given | what the sub-agent did | main conversation>
- Likely cause: <the instruction file and the line or missing line that led to it>
- Suggested change: <one concrete edit to one file>

## Friction the run reported
Each "Friction" and "Assumed" entry from the run log, with the file it points at and a suggested change.

## Known suspects
Each one: confirmed, cleared, or not exercised.

## Cost
A table of sub-agents: type, what for, tokens, tool uses. Then the total.

## All checks
A table: number, pass / fail / could not tell, evidence in a few words.
```

## Cleaning up afterwards

Tell the user these steps; do not run them.

- `test-runs/` is ignored by git; delete the folder to run the test again from scratch.
- The run adds a session document under `test-wiki/personal/raw/sessions/`. Delete it, or it will be filed the next time filing is tried.
