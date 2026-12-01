# Add an animation

- An animation is added like a chart (`add-a-chart.md`): its visual script in `sections/sN_<name>.visual.js`, its motion script in the `.py` as `SCRIPT`.
- It plays once when it scrolls into view and gets a Replay button. In print, screenshots and with reduced motion it shows its end state.

Step 1: pick one
- The library's `support/index/animations.md`. Only ones that fit a report (not AN-09), and only ones with a visual script.

Step 2: add it (in the report folder)
```
python run.py show AN-06
python run.py add-section focus_region --use AN-06 --source claims --slot label=region --slot value=paid_amount
```
- Shaping options as for a chart (`--period`, `--top`, `--by`, `--agg`, `--where`, `--compare`).

Count up a section's figures
- In its `.py`: `MOTION = "count-up"`. Every big figure (`.lib-big`) counts up to the value it shows.

Step 3: build and look
- `python run.py report`, `python run.py shot` (end state). Open the page to see it play.
