---
name: presentation
description: Build or change a slide deck (reveal.js HTML) from existing work - the project log or results log, an analysis report, a dashboard, a plan - by copying slides, charts, tables and animations from the design library and filling them with real data. Use for "make a deck / slides / presentation / readout on ...", or to change, restyle or refresh a deck. Not for .pptx, and not for a written report (that is the reports skill).
---

# Presentation

This skill makes slide decks to present or to send: one HTML file that opens in a browser, with real charts. Every slide starts as a copy of a slide, chart, table, hero card or animation from the design library, is filled from a data file or an analysis report, and is then reworded by hand. The deck keeps a snapshot of its data and refreshes it with one command.

## A deck on disk

```
decks/<name>/
  slides/             one file per slide (01-<name>.html, 02-...), in order    edit these
  styles.css          spacing and size settings at the top, then the theme     edit the settings only
  presentation.html   the deck itself, rebuilt from slides/ every time         open and send it; never edit
  host-runtime.js     the library's chart engine, copied in                    never edit
  host-motion.js      the library's animation engine (decks with animations)   never edit
  <font>-OFL.txt      the licence of a theme's font (themes TH-04 to TH-07)    send it with the deck
```

To send a deck: `presentation.html` and `styles.css` (and the licence file, if there is one). It needs internet to open. To send one file that opens with no internet: the `offline-html` skill, `pack` on `presentation.html`; send the `-offline.html` copy.

## How it works

1. Pick each slide, chart, table or animation by its id from the design library's lists.
2. Copy it in: one command writes it into the deck as its own slide file.
3. Point it at data: the same command fills it from a data file or a report table and records where the data came from.
4. Edit that one file: reword the lines marked WORD, every figure as a placeholder the data fills (`{latest:$short}`); change the chart if needed.
5. Build, check and look at the contact sheet of every slide.
6. When the data changes, one command refills every chart; words written as placeholders (`{largest:$short}`) follow it, and typed figures that went out of date are listed.
7. A slide you like can be saved back to the library as a new item.

## Where decks go

- By default in `decks/<name>/`, beside the project's `CLAUDE.md` (or in the current folder when there is none).
- The map can override this. The map is the `## Map` section the work skill writes into a project's `CLAUDE.md`; a row whose "Holds" cell starts with "Decks", or a line `Decks: <folder>`, names the decks folder (a row for one deck's own folder, `decks/<name>/`, names its parent).

## Rules

- Before building, agree the storyline: the audience, the one message, and the sections, each with its purpose, its number of slides and each slide's purpose. No chart types yet. Then agree the visuals: a library id per slide, its layout picked for the amount of content, and the table in `data/` its figures come from, and for anything the library lacks, a stand-in or a new slide (`references/make-your-own-slide.md`). Told "just do it": list what you assumed.
- One purpose per slide. The headline says what the slide is about; a number in it only when that helps.
- Every headline, bullet, label under a figure and note starts with a capital; sentence case throughout; acronyms as the project writes them (PMPM, HCC); a term keeps one casing across the deck, a chart's own text included. `build` and `check` warn on a text that starts lowercase.
- A slide with a chart, table or hero card says what it shows in its bullets or text spots; `check` warns while they are empty or sample wording. Title, agenda, divider and statement slides are not checked. The build and `check` also warn on wording from the library's list (long dashes, filler phrases, unfilled text). These are warnings: fix them, or leave one that does not apply.
- Pictures: the contact sheet (`sheet.png`, written to the temporary folder, never the deck folder) only, once, after all the slides are in. Twice at most. Never a single slide's image. `screenshot.js` uses Chrome, then Edge, and prints `check: page error` and `check: failed request` lines: things to fix.
- A slide may show a result, part of the plan, what was done, or a file someone handed over. A slide with no figure needs no data.
- A figure in the words, footnote included, is a placeholder, never typed: `add`, `data` and `show <deck> <slide>` print each one ready to paste (`{latest:$short}`, `{row[West]:,}`, `{diff[West,East]:,}`). So is a period or month the data defines (`{first_label:month_long} to {latest_label:month_long}`). A figure not listed goes into a table in the project's `data/` folder that the slide reads, written unrounded by the project's script, never by hand; a text or figure slide takes data too (`data`). Type a figure only when no data can hold it (a year no data defines). `build` and `check` warn on a typed figure the slide's data holds.
- Every figure comes from data, never from memory. A slide's footnote is one simple line: what data, what period, what was left out ("Comes from claims data, January to December 2026; denied claims left out"). A table or set of figures gets one footnote, never one per figure. No finding numbers, log ids, script names or file paths go on a slide. A figure with no source is not used.
- Words about what holds across versions (definitions, basis, causes) come from the project log (`project-log.md`); a period's takeaways from the version's `results.md`, its figures from the script. In a rerun project (`Rerun: yes`) a delivered deck is copied into `versions/<period>/<name>-<period>.html`; a rerun of the same version, or a wording change to the latest deck, overwrites those copies and records nothing; an earlier version's files are never touched.
- A missing part never blocks: the slide goes in and a `MANUAL:` line says what to finish by hand.
- Edit slide files only; never `presentation.html` or the scripts.
- No real company names or logos in the deck's own words; names that are in the data may show.

## To do this | Read this

| To do this | Read this |
| --- | --- |
| Start a new deck | `references/make-a-deck.md` |
| Add a slide, chart, table or hero card, with or without data | `references/add-a-slide.md` |
| Add an animation | `references/add-an-animation.md` |
| Reword a slide or change its chart; placeholder spellings; data for a text slide's words | `references/change-a-slide.md` |
| Open a deck in dev mode: labels, marked text, reword by clicking | `references/dev-mode.md` |
| Make a slide the library does not have | `references/make-your-own-slide.md` |
| Refresh the figures after the data changed | `references/refresh-the-data.md` |
| Change the theme, spacing, title or where the chart sits | `references/change-theme-or-layout.md` |
| Save a slide you like to the library | `references/save-a-visual-to-the-library.md` |
| Work on a deck made before slides were separate files | `references/older-decks.md` |

Deck engine adapted from github.com/ryanbbrown/revealjs-skill (MIT, see `LICENSE-revealjs-skill`).
