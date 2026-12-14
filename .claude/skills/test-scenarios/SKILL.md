---
name: test-scenarios
description: Runs test scenarios on the toolkit's real workers - an ordinary job handed to builder-sonnet on a throwaway copy of the sample project, judged afterwards from its saved record (turns, tokens, pages read, commands run, errors). Use for "run the test scenarios", "test the builders", "run scenario 5". For the toolkit's author. Always says what it will run and waits for yes first.
---

# Test scenarios

A real worker gets an ordinary job on a throwaway copy. It is never told it is a test. Afterwards its saved record shows what it did.

## The gate

Before anything runs, tell the user:

- which scenarios (all, or the ones they named) and how many workers that is;
- that each runs once.

Then wait for yes. A request that names no scenarios: ask which, and suggest a handful.

## The scenarios

`scenarios.md`, beside this page. One block per scenario: the request in a user's words, the handoff the worker is sent, and what is expected.

- To change the list, edit that file. A new scenario copies the form of the one above it.
- A handoff is written as a working session would write it: the form in the main agent instructions. Never a hint, never a page to read, never the word "test".

## A run

`<scripts>` is this skill's `scripts/` folder. `<run>` is a new folder, `../Toolkit Samples/test-runs/<YYYY-MM-DD>-<HHMM>/`, beside this repo.

1. Before the first worker: `python <scripts>/link_check.py`, from the repo's top folder. It lists pointers in the instruction pages to things that are not there. Any: tell the user before going on.
2. A fresh copy per scenario: `python <scripts>/fresh_copy.py "<run>" <id>`. It makes `<run>/<id>/` holding `sample-project/`, `design-library/` and `.claude/reference/`.
3. Launch the scenario's worker with its handoff. `<project>` is the copied project and `<library>` the copied library, as full paths.
4. The first two scenarios run alone, to prove the copy and the record work. Then the rest, four at a time.
   - Scenarios that add to the design library run its build. Those go one at a time.
5. Each runs once. No rerun and no follow-up message to a worker, whatever it reports.
6. A worker finishes: one line to the user. Note its agent id and whether it said done, not done, or broke.
7. Write `<run>/results.json`: one entry per scenario with `scenario`, `title`, `agent`, `needed`, `allowed_commands` and `result`. `needed` and `allowed_commands` are the scenario's Expect lines.
8. The table: `python <scripts>/worker_record.py table "<run>/results.json"`. One worker in detail: `python <scripts>/worker_record.py record <agent id>`.

## The report

- The table as printed: result, model, turns, tool calls, cache write, cache read, output, cost, minutes, pages read, pages it did not need, commands nobody asked for, errors.
- Cost follows cache write and output. A turn's cache read is cheap.
- Then the problems, worst first: an error, a job that cost far more than its like, a refresh or full check its handoff did not name, a page the job did not need, a file that holds fonts opened.
- For each problem: the scenario, what happened (from the record), why, and the fix proposed: which page or script would change.
- Say of each cause whether it is in the toolkit or only in the sample project or the scenario's wording. A fix must hold for any project.
- Fix nothing. The user decides.
- The copies stay in `<run>` for the user to open. To remove one: `python <scripts>/fresh_copy.py --remove "<run>/<id>"`.

## Good to know

- The sample project is on the author's computer only. No sample: say so and stop.
- Workers are the repo's own `builder-sonnet` and `builder-haiku`, launched exactly as a working session would launch them. Never another model.
- A session keeps the worker pages it started with. A worker's page was changed in this session: say so and stop. The run belongs in a new session.
- A copy shares the sample's `node_modules`. A worker that runs `npm install` changes the original's.
