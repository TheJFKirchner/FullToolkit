# The design library

Ready-made pieces in `design-library/`, beside `.claude`. A project may use a library somewhere else: your handoff or the project's map (`Design library:`) says where. A report, deck or dashboard copies a piece and owns the copy. Nothing links back.

## Where things are

| In the library | Holds |
| --- | --- |
| `gallery.html` | Every item, drawn, to look through |
| `support/index.md` | The kinds of item, each with its list |
| `support/index/<kind>.md` | One line per item: id, name, what it is for, the columns it needs |
| `items/<kind>/` | The items |
| `support/` | The library's own code and its build |

## An item

- One file under one id, named `<id>-<name>`. Its top lines say what it is for (`Use for ...`) and the columns it needs (`data:`).
- It carries a few made-up sample rows and draws itself from them. That is how the gallery shows it.
- Its colours and fonts are theme names (`var(--blue)`), so it takes any theme.

| Kind | Folder | Id starts | File |
| --- | --- | --- | --- |
| Chart | `charts` | `CT` | `.visual.js` |
| Animated chart | `animations` | `AN` | `.visual.js` |
| Table | `tables` | `TB` | `.jsx` |
| Hero card | `hero-cards` | `HC` | `.jsx` |
| Text box | `layout` | `LY` | `.jsx` |
| Control | `controls` | `CL` | `.jsx` |
| Slide | `slides` | `FR` `EX` `LV` `CH` `CP` `BD` `UN` `DE` `BK` | `.jsx` |
| Tabs or rail | `nav` | `NV` | `.js` |
| Motion | `motion` | `MO` | `.js` |
| Effect | `effects` | `FX` | `.css` |
| Card frame | `card-frames` | `CF` | `.css` |
| Theme | `themes` | `TH` | `.css`; a folder (`item.md`, `theme.css`) when it carries a font |
| Font set | `font-sets` | `FS` | `.css`; a folder (`item.md`, `fonts.css`) when it carries a font |
| Masthead | `mastheads` | `MH` | a folder: `item.md`, `masthead.html`, `masthead.css`, `sample.json`, one `.visual.js` per box |
| Shell | `shells` | `SH` | a folder: `item.md`, `frame.html`, `frame.css`, `sample.json` |

## Picking one

- Your handoff names one (`CT-05`): use it.
- It names none: read the kind's list. One fits: use it, and say which in your reply.
- None fits: write the output's own piece. Add nothing to the library unless that is your job.

## Font files

Never open a file that holds fonts: `fonts.css`, `theme-fonts.css`, any `.css` in a font set. They hold whole fonts and are huge. Copy the file. Do not read it.

## Where next

| For | Page |
| --- | --- |
| Putting an item into a report, deck or dashboard | `using-an-item.md` |
| Adding, renaming or retiring an item | `adding-an-item.md` |
| The code of a chart | `writing-a-chart.md` |
