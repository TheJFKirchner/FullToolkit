# Look and motion

## The look

- Theme and fonts: copy a library theme's CSS over `theme/theme.css`, a font set's over `theme/fonts.css`. Which one: the `design-plus` skill's main page; the brief names one: that one.
- One colour or size for this deck: the value in `theme/theme.css`. Never in a slide, never in `tool/`.
- A slide's layout is its own: the layout function in its file. `<Slide className="section-divider">`: a title layout. `<Headline as="h1">`: a large title.

## Between slides

In the map:

- `"transition"`: `none`, `fade`, `slide`, `convex`, `concave`, `zoom`. On a slide's line: that slide only.
- `"speed"`: `default`, `fast`, `slow`.
- A library effect: copy `items/effects/<id>-<name>.css` to `theme/motion/<name>.css`, then `"transition": "<name>"`.

## Build steps

Parts of a slide shown one click at a time.

- On the slide's line: `"builds": ["chart", "bullets"]`: those parts, in that order. A part is `kicker`, `headline`, `chart`, `cards`, `table`, `text`, `bullets`, `commentary` or `footnote`; a second of a kind: `chart2`. The check refuses any other name.
- `"build": "fade-in"` in the map: the effect file `theme/motion/fade-in.css` runs every build step. Left out: a plain fade.

## Motion in a chart

- Copy `items/motion/<id>-<name>.js` to `theme/motion/<name>.js`.
- On the slide's line: `"motion": { "chart": "draw-in" }`. One that takes a setting: `{ "chart": { "kind": "focus", "on": "Facility" } }`.
- The library's motions: draw-in, grow, count-up, focus.
- Motion earns its place when it shows the point (a line that draws to its peak). Never on every slide.

## Then

- `python tool/check.py`: it counts the build steps and motions against the map, and names a motion or effect whose file is missing.
- Pictures and the check show every part, with no transition.
- Your reply: what changed and which library item it came from.
