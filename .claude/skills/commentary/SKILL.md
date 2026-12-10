---
name: commentary
description: Commentary on a report, deck or dashboard - the written words that change version to version and are not filled from the data. Use to add a piece of commentary, set up a deliverable's commentary shell, start a new version's commentary, or regenerate commentary ("add commentary under this chart", "regenerate the commentary"). The only way the commentary-generator subagent is launched. Not for labels, axis names, footnotes, basis lines or sentences whose figures are filled from the data.
---

# Commentary

Written words on a deliverable that change version to version.

- Not commentary: a label, an axis name, a footnote, a basis line, a definition, a sentence whose figures are filled from the data.
- One folder, `commentary/`, in the deliverable's folder (a deck: in its `slides/` folder):
  - `shell.json`: what each piece is for. One file for every version. Its `commentary` is always empty.
  - `<version>.json`: the words, one file per version (`2026-11.json`).
  - `commentary.json`: the words of a deliverable with no versions.
- Never typed into a page file. Shown by id: `[[C1]]`. Where an id may go: the deliverable's skill.
- A dashboard's versions, and a piece that follows its filters: `references/dashboards.md`.

## Versions

- A version: one run of the deliverable that is handed out or kept: a period, a release, a dashboard's "data as of" value.
- Its name: the plan's (the Rerun line's `Versions:`). It is the file's name. Letters, digits, `-`, `_`, `.`; never `shell` or `commentary`.
- A report or deck: `"version": "2026-11"` in its `page-map.json` names the file it is built with. No line: `commentary.json`.
- A later version never changes an earlier one's file. Regenerating November rewrites `2026-11.json`; December gets `2026-12.json`.
- An earlier version rebuilt: set its `version` line; its own words show.
- The page names a version with no file: the build stops and names the file.

## The shell

```json
[
  { "id": "C1", "writer": "agent",
    "about": "What drove the change in paid claims? Two bullets: the driver, then its size.",
    "sample": "Professional claims drove most of the rise, up $1.2M on the prior year.",
    "reads": ["python analytics/monthly.py --period <version>"],
    "commentary": "", "source": "", "note": "" },
  { "id": "C2", "writer": "user",
    "about": "Why March spiked.",
    "commentary": "", "source": "", "note": "" }
]
```

| Field | What it is |
| --- | --- |
| `id` | `C1`, `C2` ... Never reused |
| `writer` | `agent`: the subagent writes it. `user`: the user does |
| `about` | What it is for and how to write it: the question, the length, how figures are written if it matters |
| `sample` | Optional. A real example of a good one, given by the user. Never invented: none given, leave it out. Shape and tone only, never its figures |
| `reads` | `agent` only. Commands to run: scripts the project already has. The agent reads what each prints, or the small file it says it wrote. Run from the project folder, so every path starts there (`python reports/claims-review/run.py ...`). A dashboard's: run from the dashboard folder. Never a data file |

- `<version>` in a `reads` command: the version being written. Never a period typed into the shell.
- No script prints what a piece needs: no `agent` piece yet. A builder adds the script first (`work-grill`).
- Unsure whether a script prints it: one `builder-haiku` lookup, before the shell is written.

## A words file

```json
{ "written_for": { "deliverable": "Claims review report", "version": "2026-11",
                   "identified_by": "claims paid to November 2026" },
  "items": [
    { "id": "C1", "writer": "agent", "about": "...", "reads": ["..."],
      "commentary": "...", "source": "...", "note": "", "generated": "2026-12-03T09:10" }
  ] }
```

- `written_for`: a label for whoever opens the file. Nothing reads it to choose a file. The check warns when its `version` is not the file's name.
  - `identified_by`: what makes this version this version, in plain words: the period, the data's cut-off, a dashboard's slow filter values.
- `items`: the shell's items, plus:

| Field | What it is |
| --- | --- |
| `commentary` | The words. One string |
| `source` | `agent`: the file or table, the cells and values, the computation. `user`: who said it and when |
| `note` | The agent's concerns: what it could not write, and why. Empty when none |
| `generated` | When the agent wrote it, `YYYY-MM-DDTHH:MM` |

- A `user` piece with no words yet: `[user to write]`. The user fills it, in dev mode or in the file.
- A `user` piece with words: kept as it is on every regenerate of its version.
- A dev mode edit saves to the words file in use. The shell is not touched.
- To stop the agent rewriting a piece: `"writer": "user"` in the shell. Its words, `source` and `generated` in the version's file stay as they were.
- An `agent` piece taking the place of one the user wrote: ask first.
- A piece still `[user to write]`: tell the user before the page is handed out.
- A piece no page shows (the build warns): tell the user. Place it or drop it.
- You may read every file in `commentary/`. A builder edits them. Where a piece sits on a page: tell the builder the section, tab or slide; never open a page file.
- `user` commentary: words only; a figure goes in a sentence filled from the data, beside it.
- `agent` commentary may state figures; each is named in `source`.
- Words and no `shell.json`: the builder makes the shell first, every existing item `"writer": "user"`, its `about` one line on what the piece says.
- Loose `commentary.json` or `commentary-shell.json` in the deliverable's folder (the earlier layout): the build stops and says how to move them. A builder does it by hand.

## Add a piece

The build stops on a `[[C1]]` with no item in the words file, so in this order:

1. Agree with the user: what it is about, who writes it, what an `agent` piece reads, a sample if they have one.
2. A builder adds the item to the shell. `user`: also to the version's words file, as `[user to write]`.
3. `agent`: regenerate that id (below).
4. The builder adds `[[C1]]` to the page and rebuilds (the deliverable's skill).

## A new version

Its words file does not exist yet. In this order:

1. `agent` pieces: regenerate for the new version (below); the generator makes the file. None: a builder makes it by hand, `written_for` and every shell item as `[user to write]`.
2. Every `user` piece starts as `[user to write]`. Never carried over.
3. Show the user each `user` piece's words from the last version, with its id, read from that version's file: reuse, or rewrite.
4. A report or deck: the builder sets `"version"` in the page map and rebuilds.

## Regenerate

Costs a subagent run. Only when the user asks, or as the commentary step of a deliverable's rerun steps. Never on a rebuild.

1. Tell the user the version and which ids will be rewritten. Hand edits to them are replaced.
2. Launch `commentary-generator` once:

```
Deliverable folder: <path>
Project folder: <path>
Generated: <now, YYYY-MM-DDTHH:MM>
Version: <name>   or   none
Written for: <the deliverable in plain words>; <what identifies this version>
Ids: all | C1, C3
```

   A deck: Deliverable folder is its `slides/` folder, the one that holds `commentary/`.

3. It writes that version's file only: the `agent` items filled, every other item kept. No other version's file is opened.
4. Give the user each `note`. Rebuild the deliverable (its skill). Show each rewritten piece: keep, edit or regenerate.

- Never write commentary in the main conversation.
- A piece the agent could not write is not shipped: fix what it reads, or change `about` with the user.

## Audit

Optional. Only when the user asks. Costs a subagent run.

1. Launch `commentary-auditor` once: the deliverable folder, the project folder, the version (or none), ids (all, or a list).
2. It reruns each piece's `reads` and tries to disprove the commentary. It changes nothing.
3. Give the user its lines as they are. The user reviews each; nothing is edited unasked.
