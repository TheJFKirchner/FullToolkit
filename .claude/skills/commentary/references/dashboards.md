# Dashboard commentary

## Versions

- The dashboard's version filter (its slow filter marked `"version": true`) names the versions. The words file for a value: `commentary/<value>.json` (`commentary/2026-09.json`).
- The page shows the commentary of the version on screen. No file for that value: no commentary. Never another version's words.
- No version filter: `"version"` in `page-map.json` names the file, as for a report. No line: `commentary/commentary.json`.
- `written_for`'s `identified_by`: the slow filter values the words were written under ("data as of 2026-09").
- A new version: its data copy is pulled first (the dashboard's rerun steps). Then "A new version" on the skill's front page. Nothing is rebuilt: the page reads the new file.
- The new version is live as soon as its copy is saved, and a `user` piece shows as `[user to write]` until it is filled. Give the user those pieces, with last version's words, in the same reply as the rerun's result.
- An earlier version's words rewritten: regenerate with that Version. Its data copy must still be saved.
- A data copy dropped for age keeps its commentary file.
- A second slow filter that is not the version: a piece follows it as it follows any filter (below), with one `reads` command per value, `--set <name>=<value>`.

## A piece that follows the filters

For text that must change with a filter. Text that stays the same under every filter is an ordinary piece (`[[C1]]`).

- Templated text ("cost was $X, up Y%") belongs in the section's `note`, not here.

### The shell item

```json
{ "id": "C1", "writer": "agent", "section": "s2_paid_by_month", "per": ["region"],
  "about": "What drove the change in paid claims? Two bullets.",
  "reads": ["python run.py tables --sections s2_paid_by_month --by region --set as_of=<version>", "project-log.md"],
  "commentary": "", "source": "", "note": "" }
```

- `section`: the section whose data it describes. Shown there: `"<section id>": "C1"` under `commentary` in the dashboard's `page-map.json`.
- `per`: the fast filters it follows. One scenario per value, plus "all". More than about 50 scenarios: narrow. Never the version filter.
- Another filter that reaches the section: cover its values too, or accept the text hides when it is set. Tell the user which.
- `reads`: the `tables` command, run from the dashboard folder. `--set <version filter>=<version>` runs it on that version's saved copy; left out: the copy the page opens on. It prints the file it wrote; the agent reads that. Never a script of your own against the engine.
- A figure the tables lack (a change, a comparison period): a builder adds it to the section's table first (its topic's calculations file). The agent may only take a difference, a share or a ratio of what is printed.
- The section already shows a hand-written piece: ask before an `agent` piece replaces it.
- The tables must answer `about`, not copy the chart: a trend question needs a comparison period.
- Causes and definitions: name `plan.md` or `project-log.md` in `reads`. The only files `reads` may name.

### The filled items

One item per scenario, all sharing the id, in the version's words file:

- `commentary`: a list of strings, one per bullet.
- `filters`: column and value for each filter the scenario sets. Left out for "all".
- `source`: `<section id>, <filters>: <table or metric keys>; <computation>`.
- Shown only when its `filters` equal the filters set, among those that reach its section. No match: nothing shown.
- Dev mode shows a newly generated item unchecked, even with the same words.

## After a regenerate

- Check by eye: every number in one item per piece, and every bullet that compares scenarios.
- Open the dashboard on that version with a filter set; check the text shows.
- Tell the user any headline that changed (largest, fastest, direction).
- The project map's `dashboard/` row: "Commentary: C1 on <section title>, per <filter>; hides when <other filter> is set."
