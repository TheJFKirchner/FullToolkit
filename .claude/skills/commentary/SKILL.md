---
name: commentary
description: Commentary on a report, deck or dashboard - the written words that change version to version and are not filled from the data. Use to add a piece of commentary, set up a deliverable's commentary shell, or regenerate commentary ("add commentary under this chart", "regenerate the commentary"). The only way the commentary-generator subagent is launched. Not for labels, axis names, footnotes, basis lines or sentences whose figures are filled from the data.
---

# Commentary

Written words on a deliverable that change version to version.

- Not commentary: a label, an axis name, a footnote, a basis line, a definition, a sentence whose figures are filled from the data.
- Two files, in the deliverable's folder (a deck: its `slides/` folder):
  - `commentary-shell.json`: what each piece is for. Its `commentary` is always empty.
  - `commentary.json`: the same items, filled. The page reads this one.
- Never typed into a page file. Shown by id: `[[C1]]`. Where an id may go: the deliverable's skill.
- A dashboard piece that follows the filters: `references/dashboards.md`.

## The shell

```json
[
  { "id": "C1", "writer": "agent",
    "about": "What drove the change in paid claims? Two bullets: the driver, then its size.",
    "sample": "Professional claims drove most of the rise, up $1.2M on the prior year.",
    "reads": ["python analytics/monthly.py --period 2026-12"],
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

- No script prints what a piece needs: no `agent` piece yet. A builder adds the script first (`work-grill`).
- Unsure whether a script prints it: one `builder-haiku` lookup, before the shell is written.

## The filled file

`commentary.json`: the shell's items, plus:

| Field | What it is |
| --- | --- |
| `commentary` | The words. One string |
| `source` | `agent`: the file or table, the cells and values, the computation. `user`: who said it and when |
| `note` | The agent's concerns: what it could not write, and why. Empty when none |
| `generated` | When the agent wrote it, `YYYY-MM-DDTHH:MM` |

- A `user` piece with no words yet: `[user to write]`. The user fills it, in dev mode or in the file.
- A `user` piece with words: kept as it is, every time.
- A dev mode edit saves to `commentary.json`. The shell is not touched.
- To stop the agent rewriting a piece: `"writer": "user"` in the shell. Nothing else changes; its words, `source` and `generated` in `commentary.json` stay as they were.
- An `agent` piece taking the place of one the user wrote: ask first.
- A piece still `[user to write]`: tell the user before the page is handed out.
- A piece no page shows (the build warns): tell the user. Place it or drop it.
- The main conversation may read both files. A builder edits them. Where a piece sits on a page: tell the builder the section, tab or slide; never open a page file.
- `user` commentary: words only; a figure goes in a sentence filled from the data, beside it.
- `agent` commentary may state figures; each is named in `source`.

- A deliverable with a `commentary.json` and no shell: the builder makes the shell first, every existing item `"writer": "user"`, its `about` one line on what the piece says.

## Add a piece

The build stops on a `[[C1]]` with no item in `commentary.json`, so in this order:

1. Agree with the user: what it is about, who writes it, what an `agent` piece reads, a sample if they have one.
2. A builder adds the item to the shell. `user`: also to `commentary.json`, as `[user to write]`.
3. `agent`: regenerate that id (below).
4. The builder adds `[[C1]]` to the page and rebuilds (the deliverable's skill).

## Regenerate

Costs a subagent run. Only when the user asks, or a new version's brief includes it. Never on a rebuild.

1. Tell the user which ids will be rewritten. Hand edits to them are replaced; the old file is kept.
2. Launch `commentary-generator` once:

```
Deliverable folder: <path>
Project folder: <path>
Generated: <now, YYYY-MM-DDTHH:MM>
Ids: all | C1, C3
```

3. It copies `commentary.json` to `commentary-history/<YYYY-MM-DD-HHMM>.json`, then fills the `agent` items.
4. Give the user each `note`. Rebuild the deliverable (its skill). Show each rewritten piece: keep, edit or regenerate.

- Never write commentary in the main conversation.
- A piece the agent could not write is not shipped: fix what it reads, or change `about` with the user.

## Audit

Optional. Only when the user asks. Costs a subagent run.

1. Launch `commentary-auditor` once: the deliverable folder, the project folder, ids (all, or a list).
2. It reruns each piece's `reads` and tries to disprove the commentary. It changes nothing.
3. Give the user its lines as they are. The user reviews each; nothing is edited unasked.
