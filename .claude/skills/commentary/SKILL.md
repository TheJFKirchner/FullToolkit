---
name: commentary
description: Commentary on a report, deck or dashboard - the written words that change version to version and are not filled from the data. The interview for a piece of commentary, and the way to its steps - add a piece, start a new version's commentary, regenerate, audit ("add commentary under this chart", "regenerate the commentary"). The only way the commentary-generator subagent is launched. Not for labels, axis names, footnotes, basis lines or sentences whose figures are filled from the data.
---

# Interview: commentary

The whole interview for a piece of commentary, inside other work or as the whole request. Running a step (add a piece, a new version, regenerate, audit): `references/steps.md`, opened then and never to plan.

## What it is

- Written words on a deliverable that change version to version.
- Not commentary: a label, an axis name, a footnote, a basis line, a definition, a sentence the data can fill ("the state with the highest claims is X"), however much it reads like commentary.
- A piece has an id (`C1`) and a writer: the agent or the user.
- One folder, `commentary/`, in the deliverable's folder:
  - `shell.json`: what each piece is for. One file for every version.
  - `<version>.json`: the words, one file per version (`2026-11.json`).
  - `commentary.json`: the words of a deliverable with no versions.
- A version: one run of the deliverable that is handed out or kept: a period, a release, a dashboard's "data as of" value.
- A later version never changes an earlier one's file.
- Never typed into a page file. Placed by id in a section's or slide's file: `<Commentary id="C1" />`. A builder places it.

## Read first

- The output has commentary: `commentary/shell.json` in its folder, for the pieces there are.
- How a piece is placed: `.claude/reference/shared/commentary.md`. The builder's page. Yours only in live mode.
- Nothing else.

## Ask

- What the piece is about, who writes it (agent or user), a sample if the user has one.
- An agent piece reads what a project script or the output's own figure prints. No script prints it: a builder adds one first, as its own step.
- Unsure whether a script prints it: one `builder-haiku` lookup.
- A dashboard: the piece follows one filter at most. Say which.
- An agent piece taking the place of one the user wrote: ask first.

## In the run plan

1. A builder lists the piece in the output's commentary files. Changes: the output's folder.
2. An agent piece: `commentary-generator` writes the words (`references/steps.md`, "Regenerate"). Changes: that version's words file.
3. A builder places the piece on the section or slide. Check: one piece.

- A user piece: steps 1 and 3 as one step. It reads `[user to write]` until the user fills it.
