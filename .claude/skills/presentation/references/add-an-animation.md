# Add a motion

`<skill>` = `.claude/skills/presentation`. `<deck>` = the deck's name or folder.

- A motion moves a chart, table or figure the deck already has. It brings no chart of its own.
- Copy it, name the slide: `node <skill>/scripts/deck.js motion <deck> MO-01 --on <slide>` (`--on <slide>.<spot>` for one of two visuals; `--set on=West` for a setting). It writes `motion/<name>.js` once and one `page-map.json` line, then builds:

```
"motion": { "paid-by-month": "draw-in", "by-region": { "kind": "focus", "on": "West" } }
```

- Without `--on`: copy only, then write the line yourself.
- Plays when its slide is shown and on Replay. Print, screenshots and reduced motion show the end state.
- The four: `MO-01` draw-in (line, area), `MO-02` grow (bars, columns, meter bars), `MO-03` count-up (hero card, big figure, table total), `MO-04` focus (bar, column, pie, multi-line, table rows: all but one in grey; `on` names its label).
- Older deck: `deck.js update-library <deck>` first (the runtime must know motions).
- Build stops on a slide not in the deck, or a motion with no file in `motion/`.
- `deck.js list` shows each motion line.

## An animated chart

AN-03, 04, 05, 07, 08, 10 (the library's `support/index/animations.md`) move a chart of their own: add like any chart slide (`add-a-slide.md`), `add <deck> AN-xx --data ...`. Its spot plays on its slide and has Replay.
