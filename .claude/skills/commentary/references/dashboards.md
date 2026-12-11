# Dashboard commentary

## Versions

- `"commentary": "<filter name>"` in `dashboard.json` names the filter the commentary follows (a month, a "data as of" value). Its values name the versions: `commentary/<value>.json` (`commentary/2026-09.json`).
- The page shows the commentary of the value chosen. No file for that value, or the filter on all: no commentary. Never another version's words.
- No such line: `commentary/commentary.json`, shown under every filter choice.
- `written_for`'s `identified_by`: the filter value the words were written under ("month 2026-09").
- A new version: the data is refreshed first (the dashboard's refresh steps). Then "A new version" on the skill's front page. Nothing is rebuilt: the page reads the new file.
- A `user` piece shows as `[user to write]` until it is filled. Give the user those pieces, with last version's words, in the same reply as the refresh's result.

## A piece that follows other filters

For text that must change with a filter that is not the version. Text that stays the same under every filter is an ordinary piece.

- Templated text ("cost was $X, up Y%") is a sentence in the section's file, its figures from the data. Not commentary.

### The shell item

```json
{ "id": "C1", "writer": "agent", "section": "S2", "per": ["claim_type"],
  "about": "What drove the change in paid claims? Two bullets.",
  "reads": ["python tool/figure.py monthly.trend --filter month=<version> --by claim_type", "project-log.md"],
  "commentary": "", "source": "", "note": "" }
```

- `section`: the section it sits in, by id.
- `per`: the filters it follows. One scenario per value, plus "all". More than about 50 scenarios: narrow. Never the version filter.
- Another filter that reaches the section: cover its values too, or accept the text hides when it is set. Tell the user which.
- `reads`: `python tool/figure.py <table>.<function>`, run from the dashboard folder: it prints what the section's figure returns. `--filter name=value` narrows it; `--by <filter>` prints it once per value and once for all. Never a data file. Causes and definitions: `plan.md` or `project-log.md`, the only files `reads` may name.
- A figure the section's figure lacks (a change, a comparison period): a builder adds it to the table file first. The agent may only take a difference, a share or a ratio of what is printed.
- The section already shows a hand-written piece: ask before an `agent` piece replaces it.

### The filled items

One item per scenario, all sharing the id, in the version's words file:

- `commentary`: a list of strings, one per bullet.
- `filters`: column and value for each filter the scenario sets. Left out for "all".
- Shown only when its `filters` equal the filters set, among those its section follows. No match: nothing shown.
- Dev mode shows a newly generated item unchecked, even with the same words.

## After a regenerate

- Check by eye: every number in one item per piece, and every bullet that compares scenarios.
- Tell the user any headline that changed (largest, fastest, direction).
- The project map's dashboard row: "Commentary: C1 on <section title>, per <filter>; hides when <other filter> is set."
