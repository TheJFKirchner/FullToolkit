# Export tests

Four quick runs before the toolkit is handed to other people. Each asks one thing: can it do this without erroring, what did it cost, and does what it left behind match what we wanted. Each is a real headless session on Opus, in its own fresh copy of this repo, talking to a stand-in user and launching the real sub-agents. Nothing a run writes touches this repo or another run.

## The runs

| Run | What it does |
| --- | --- |
| [1 Analysis into a report](scenarios/run-1-analysis-report.md) | A new project, three analysis questions, a rule and a fact told in passing, a short report. Then the list of facts, findings, project log rows and Choices is read and judged |
| [2 Monthly rerun](scenarios/run-2-monthly-rerun.md) | A monthly page set up and run for July, then August in a new session |
| [3 Brain upkeep](scenarios/run-3-brain-upkeep.md) | File, ingest, promote, then a new session that needs what was filed |
| [4 Dashboard commentary](scenarios/run-4-dashboard-commentary.md) | Generated commentary: made, regenerated, refreshed after a data change |

Not here because the library rebuild already exercised them: making a deck, making a dashboard, the design library.

## A scenario file

- `Folder:` the run's own folder name. `Model:` the main session's model.
- `## Setup`: Python blocks run in the copy before the session starts.
- `## Events`: one `### <id>` per thing the user says, its words in a `>` quote. A Python block inside an event runs just before it. `SESSION BREAK` on its own line starts a new session.
- `## Pretend user`: what the stand-in user says when asked. The session never sees it.
- `## What to look at`: three or four things to read afterwards. No check tables.

## Running one

```
python plans/export-tests/driver.py plans/export-tests/scenarios/run-1-analysis-report.md
```

- The four runs share nothing and can be started together.
- `--fresh` sets an earlier run of the same name aside (under `_old/`) and starts again.
- `--max-events 3` stops after three events.
- `--root <folder>` puts the runs somewhere else. Default: `toolkit-test-runs` in your home folder, outside OneDrive.

What the driver does:

1. Clones this repo's last commit into `<root>/<folder>/`, cuts the clone's link to this repo, removes `plans/` and `Features/` from it, runs the Setup blocks, and commits a baseline.
2. Sends each event to a headless session opened in that folder. After each reply a stand-in user either answers what the session asked, from the scenario's sheet, or says the event is done.
3. Ends the cost count and writes `cost.md`.
4. Only then asks each session to write up what happened in it.

## What a run leaves

| Place | Holds |
| --- | --- |
| `<root>/<folder>/` | The copy the session worked in. `git status` there shows every file it wrote or changed |
| `<root>/<folder>/_test/` | The session's own report, one per session |
| `<root>/_results/<folder>/conversation.md` | Every user message and every reply |
| `<root>/_results/<folder>/cost.md` | Tokens and cost per event, per model and per sub-agent |
| `<root>/_results/<folder>/changed-files.txt` | `git status --short` of the copy at the end |
| `<root>/_results/<folder>/driver.log` | What the driver did and when |

Problems are reported with their cost. Fixes are agreed afterwards, not made during the run.
