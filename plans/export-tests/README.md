# Export tests

Twelve tests to run before the toolkit is handed to other people. Each is a real headless session on Opus, opened in its own fresh copy of this repo, talking to a stand-in user and launching the real sub-agents. Nothing a test writes touches this repo or another test.

## The tests

| Test | What it covers |
| --- | --- |
| [01 New project and wiki recall](scenarios/test-01-new-project-wiki-recall.md) | A new project whose method and client facts are only in the wiki: `brain-cite`, `braincite.md`, Choices, the brief, answers from the wiki, a wrong wiki line caught |
| [02 Recording and routing](scenarios/test-02-recording-and-routing.md) | The findings framework across 21 everyday asks: project log, results log, Choices, small changes, a threshold change, becoming a regular project |
| [03 Monthly rerun](scenarios/test-03-monthly-rerun.md) | A rerun project over three months and four sessions: versions, a rule changed from a date, a corrected file, questions answered from the files |
| [04 Data asset](scenarios/test-04-data-asset.md) | A table kept up to date in place: small changes, a rebuild, a change of grain |
| [05 Report](scenarios/test-05-report.md) | A report made, changed, exported to Excel, rerun, packed into one file, finalized |
| [06 Deck](scenarios/test-06-deck.md) | A deck from the logs, changed, restyled, refreshed, packed, a slide saved to the library |
| [07 Dashboard](scenarios/test-07-dashboard.md) | A new dashboard from a fresh copy: both plans, sections, filters, an offline file |
| [08 Dashboard commentary](scenarios/test-08-dashboard-commentary.md) | Generated commentary: agreed, generated, regenerated, refreshed |
| [09 Design library](scenarios/test-09-design-library.md) | "Save that", a new theme, a rename, a retirement, the add-test |
| [10 Brain upkeep](scenarios/test-10-brain-upkeep.md) | File, ingest, promote, then a new piece of work that needs what was ingested |
| [11 Dev mode](scenarios/test-11-dev-mode.md) | Labels, a pasted reference line, the marks, a change asked for by label |
| [12 Restraint](scenarios/test-12-restraint.md) | Eleven small asks, each with a wrong move that is easy to make |

## A scenario file

- `Folder:` the test's own folder name (`test-01` ... `test-12`). `Model:` the main session's model.
- `## Setup`: Python blocks run in the copy before the session starts (test equipment).
- `## Events`: one `### <id>` per thing the user says, its words in a `>` quote. A Python block inside an event runs just before it. `SESSION BREAK` on its own line starts a new session.
- `## Pretend user`: what the stand-in user knows and says when asked. The session under test never sees it.
- `## Checks`: what the checker looks for afterwards. The session never sees it either: `plans/` is taken out of its copy.

## Running one

```
python plans/export-tests/driver.py plans/export-tests/scenarios/test-01-new-project-wiki-recall.md
```

- `--fresh` sets an earlier run of the same test aside (under `_old/`) and starts again.
- `--max-events 3` stops after three events (a probe).
- `--root <folder>` puts the runs somewhere else. Default: `toolkit-test-runs` in your home folder, outside OneDrive.

What the driver does:

1. Clones this repo's last commit into `<root>/test-NN/`, cuts the clone's link to this repo, removes `plans/` and `Features/` from it, fills the dashboards folder line in its `CLAUDE.md`, runs the Setup blocks, and commits a baseline.
2. Sends each event to a headless session opened in that folder. After each reply, a stand-in user (a small call with no tools) either answers what the session asked, from the scenario's sheet, or says the event is done.
3. Ends the cost count and writes `cost.md`.
4. Only then asks each session to write up everything that happened in it, with its cost table: `<root>/test-NN/_test/session-report-<n>.md`.

The session may edit files in its own folder and run the commands listed at the top of `driver.py`; anything else is refused, and each refusal is listed in `cost.md`.

## What a run leaves

| Place | Holds |
| --- | --- |
| `<root>/test-NN/` | The copy the session worked in, with everything it made. `git status` there shows every file it wrote or changed |
| `<root>/test-NN/_test/` | The session's own report, one per session |
| `<root>/_results/test-NN/conversation.md` | Every user message and every reply, in order |
| `<root>/_results/test-NN/cost.md` | Tokens and cost per event and per model, sub-agents included; the stand-in user and the report turn listed apart |
| `<root>/_results/test-NN/turns/` | The raw result of every headless call |
| `<root>/_results/test-NN/changed-files.txt` | `git status --short` of the copy at the end |
| `<root>/_results/test-NN/driver.log` | What the driver did and when |

## Checking a run

A checker (not the session that ran) goes through the scenario's `## Checks` against the copy, the conversation and the session report, and writes pass or fail with the evidence for each. Tests 02 to 04 reuse the detailed checks in `plans/feedback-and-tests.md`.

Failures are reported with their cost. Fixes are agreed afterwards, not made during the run.
