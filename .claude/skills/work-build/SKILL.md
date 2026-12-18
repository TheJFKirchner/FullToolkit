---
name: work-build
description: The brief and the build. Opened when an interview ends, or for a change to a saved brief. Shows the user the brief with its steps, waits for yes, then sends each step to a builder and tells the user what was made.
---

# Work: brief and build

Brief -> yes -> build -> done. The brief's Steps are the run plan.

## The brief

Written when the interview ends. Shown to the user. Saved on their yes: `docs/<YYYY-MM-DD>-<short-name>.md`.

```markdown
# Brief: <the request, in a few words>

- Date: <YYYY-MM-DD>
- Goal: <what we want, one or two sentences>
- For: <who uses it>. Done when: <how we know it worked>
- Reads: <data and files, by path>
- Wiki: <the `braincite.md` entries that bear on it, or none>
- Choices: <what the interview settled; Open: <question>>
- Out of scope: <what this does not do>
- Answers wanted: <analysis only: each figure by a short name, with its wiki page or its definition>

## Steps

1. <what is made or changed> | <the file or folder it changes> | <what is run or checked>

## Updates

- <YYYY-MM-DD>: <what changed, one line>
```

- A step: one thing a builder finishes alone. Two steps never change the same file.
- A refresh or a full check is a step of its own, so the yes covers it.
- A change to a saved brief: one Updates line, the steps it needs, a yes. A changed Choice: `plan.md` too.
- A new period or new inputs, nothing else: `references/brief-rerun.md`.

## The build

- On the yes, each step goes out as the handoff, one builder at a time.
- A builder reports. To the user, one line: what was made, and where.
- Beyond that line, only: a `concern:`, a `not done:`, a decision that is theirs.
- A step's "done when" not met: the same builder, with what is missing.
- All steps done: what was made and where, and the figures asked for. Short.
- A `custom` metric version was used: ask once whether to add it to the metric's page. Yes: a Facts line, worded as a version of the metric.

## A project update

A goal, the method or a deliverable changed: offer one sentence, what changed and why ("After executive feedback, removed the regional cut"). On yes: a line under `## Project update` in the session document.
