# Dashboard commentary that follows the filters

For text that must change with a filter. Text that stays the same under every filter is an ordinary piece (`[[C1]]`).

- Templated text ("cost was $X, up Y%") belongs in the dashboard code, not here.

## The shell item

```json
{ "id": "C1", "writer": "agent", "section": "s2_paid_by_month", "per": ["region"],
  "about": "What drove the change in paid claims? Two bullets.",
  "reads": ["python run.py tables --sections s2_paid_by_month --by region", "project-log.md"],
  "commentary": "", "source": "", "note": "" }
```

- `section`: the section whose data it describes. Shown there: `"commentary": "C1"` in its `settings.json` (npm form: `commentary: 'C1'` in its meta).
- `per`: the filters it follows. One scenario per value, plus "all". More than about 50 scenarios: narrow.
- Another filter that reaches the section: cover its values too, or accept the text hides when it is set. Tell the user which.
- `reads`: the `tables` command, run from the dashboard folder (npm form: `npm run tables -- --sections <id> --by <column>`). It prints the file it wrote; the agent reads that. Never a script of your own against the engine.
- A figure the tables lack (a change, a comparison period): a builder adds it to the section's own calculation first. The agent may only take a difference, a share or a ratio of what is printed.
- The section already shows a hand-written piece: ask before an `agent` piece replaces it.
- The tables must answer `about`, not copy the chart: a trend question needs a comparison period.
- Causes and definitions: name `plan.md` or `project-log.md` in `reads`. The only files `reads` may name.

## The filled items

One item per scenario, all sharing the id:

- `commentary`: a list of strings, one per bullet.
- `filters`: column and value for each filter the scenario sets. Left out for "all".
- `source`: `<section id>, <filters>: <table or metric keys>; <computation>`.
- Shown only when its `filters` equal the filters set, among those that reach its section. No match: nothing shown.
- Dev mode shows a newly generated item unchecked, even with the same words.

## After a regenerate

- Check by eye: every number in one item per piece, and every bullet that compares scenarios.
- Open the dashboard with a filter set; check the text shows.
- Tell the user any headline that changed (largest, fastest, direction).
- The project map's `dashboard/` row: "Commentary: C1 on <section title>, per <filter>; hides when <other filter> is set."
