# Add a motion

- A motion plays once on a chart, table or figure the report already has, as it scrolls into view; it gets a Replay button. Print, screenshots and reduced motion show the end state. It never brings a chart.

Step 1: copy it
- `python run.py motion MO-02` copies `motion/<name>.js` (once). Shortcut: `--on s2_name` also writes the map line (`--set on=West` for a setting).
- Older report: `python run.py update-library` first (the runtime must know motions).

Step 2: one line in `page-map.json`
- `"motion": { "s1_name": "draw-in", "s2_name": "grow", "s3_name": { "kind": "focus", "on": "West" } }`
- A section's second box: `"s2_name.visual-2": "grow"`.
- The build stops when a section is not on the page or `motion/<name>.js` is missing.

The four (`support/index/motion.md` has the ids)
- `draw-in` (MO-01): line charts.
- `grow` (MO-02): bars and columns, stacked too.
- `count-up` (MO-03): big figures in cards and tables.
- `focus` (MO-04): one category stays in colour; `on` names it (default: the largest).

- `MOTION = "count-up"` in a section's `.py` still works; the map line wins.
- An animated chart (`support/index/animations.md`) is a chart: `add-a-chart.md`.
- `python run.py report`, `python run.py shot` (end state). Open the page to see it play.
