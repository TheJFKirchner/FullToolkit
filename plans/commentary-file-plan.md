# Plan: commentary notes in one file

Written 2026-12-01, simplified 2026-12-02 to James's description. Not started. Runs after the page map and library work is finished and checked.

## The idea

- A report, deck or dashboard may have one `commentary.json`. Made only when the first note is needed.
- It holds human-derived notes that may need to change. Nothing else.
- Each note is three things:

```json
[
  { "id": "C1", "commentary": "Professional claims drove most of the second-half rise.", "source": "Trend review with finance, November 2026" },
  { "id": "C2", "commentary": "Two members account for most of the increase in facility cost.", "source": "analytics/trend_review.py, top claimants" }
]
```

- A piece's own file shows a note by its id. The words are never typed into a script, a slide or a section file.

## Two kinds of sentence in a piece

| Kind | Example | Where the words live |
| --- | --- | --- |
| From the data | "The average cost was {average:$short}" | In the piece's own file, as today. Works well; not changing |
| A note | "Professional claims drove most of the rise" | In `commentary.json`; the piece's file names the id (`C1`) |

Not notes, and not in the file: axis names, legend entries, card labels, definitions, source lines, footers.

## How it relates to what exists

- Dashboard generated commentary already uses this shape: `id`, `commentary`, `source`, plus `filters` and `generated`. Hand-written notes are the same thing without those two extras.
- Dev mode already marks written words red and data-driven words green. A note shows red, with its id and source on the card.
- The page map says where a piece sits. A note belongs to the piece that names it, so moving the piece moves its notes.

## Decided (James, 2026-12-02)

| # | Decision | Settled |
| --- | --- | --- |
| 1 | May a note hold a live figure | No. Notes are words only. A figure goes in a data sentence beside the note |
| 2 | What `source` holds | Where the note came from: a person and date, or the script that showed it. One line |
| 3 | Dashboards with generated commentary: one file or two | One file. Generated items carry `filters` and `generated`; hand-written ones do not |
| 4 | Existing written bullets in the sample project | Moved into `commentary.json` when each output is next touched, not all at once |

- The build flags a `{...}` placeholder inside a hand-written note.

## Order of work (manager view)

| Stage | What gets done | Who | At the same time? | James looks |
| --- | --- | --- | --- | --- |
| 1 | Readers confirm where written bullets are typed today in each tool | 3 readers | Together | No |
| 2 | Skill pages: the file, the two kinds of sentence, how a piece names a note. Dry run on scenarios | Main conversation, then 1 Opus sub-agent | One after the other | Yes, before code |
| 3 | Each tool shows a note by id; dev mode edits save to the file; the build names an id with no note and a note nothing uses | 3 builders: reports, decks, dashboards | Together | No |
| 4 | Sample project: one output of each kind given two or three notes; pictures; dev mode checked | 3 builders | Together | Yes |

## Not yet known

- How a piece's file names a note in each tool (a line in a section's bullets, a spot on a slide, a line in a dashboard section). Stage 1 settles it.
- Whether a library text box (summary, callout) should take its sentences from notes by default.
