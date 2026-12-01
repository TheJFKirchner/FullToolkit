# Add an animation

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

- An animation is a visual script, added like a chart (`add-a-slide.md`): same `--data`, `--from`, `--slot`, `--format`.
- Its spot carries `data-trigger="manual"`: it plays each time its slide shows, has a Replay button, and shows its end state in screenshots, print and PDF.
- Ids: the library's `support/index/animations.md`. AN-09 does not fit a deck. `show AN-xx <deck> --data <file>` lists its slots.

## As a slide of its own

```
node <skill>/scripts/deck.js animate <deck> AN-06 --data data/paid_by_type.csv --slot label=claim_type --slot value=paid_amount
```

## Into a slide already there

```
node <skill>/scripts/deck.js animate <deck> plan-figures AN-10 --data data/trend_parts.csv --slot ...
```

- Goes into the spot that holds what it moves (figure, chart, table); `--spot` to choose.
- Its script: `slides/NN-<name>.visual.js`, or `.visual-2.js` when the slide has one; a visual it replaced stays on disk and build lists it until deleted.
- No fitting spot: a slide of its own after it, with a `MANUAL:` line.

## Then

- Word its `WORD:` text, build, check, contact sheet (`add-a-slide.md`).
- Open `presentation.html`: it plays on its slide; with reduced motion set, it waits for Replay.
