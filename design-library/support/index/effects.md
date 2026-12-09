# Design library: effects

Each is a folder `items/effects/<id>-<name>/` in the library folder; list its files with `node support/item.js files <id>`.

id | type | name | purpose | library

- FX-01 | effect | rise | Use for a slide that should come up gently from a little below as it fades in, between slides; going back sinks it the same way. | library: HTML/CSS | acts: slide (the whole slide, as it arrives)
- FX-02 | effect | fade-in | Use for a build: the listed parts of a slide (a chart, then its bullets) start hidden and fade in one click at a time, in order. | library: HTML/CSS | acts: part (one part of a slide, on a click)
