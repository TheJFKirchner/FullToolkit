# Motion in a deck

Three kinds, all set by lines in the map (`deck.json`). Motion earns its place when it shows the point, like a line that draws to its peak. Not on every slide.

## Between slides

- `"transition"`: `none`, `fade`, `slide`, `convex`, `concave` or `zoom`. At the top of the map: the whole deck. On a slide's line: that slide.
- `"speed"`: `default`, `fast` or `slow`.
- A library effect: copy `items/effects/<id>-<name>.css` to the deck's `theme/motion/<name>.css`. Then `"transition": "<name>"`.

## Build steps

Parts of a slide shown one click at a time.

- On the slide's line: `"builds": ["chart", "bullets"]`. Those parts appear in that order.
- A part is `kicker`, `headline`, `chart`, `cards`, `table`, `text`, `bullets`, `commentary` or `footnote`. A second of a kind: `chart2`.
- `"build": "fade-in"` at the top of the map: the effect file `theme/motion/fade-in.css` runs every build step. Left out: a plain fade.

## Motion in a chart

- Copy the library motion `items/motion/<id>-<name>.js` to the deck's `theme/motion/<name>.js`.
- On the slide's line: `"motion": { "chart": "draw-in" }`.
- One that takes a setting: `{ "chart": { "kind": "focus", "on": "Facility" } }`.
- The library's motions: draw-in, grow, count-up, focus.

## Good to know

- The check counts the build steps and motions against the map. It names a motion or effect whose file is missing.
- Pictures and the check show every part at once, with no transition.
- Your reply: what changed and which library item it came from.
