# Decks: figures in the words follow the data by default

Status: built
Date: 2026-11-29

Trying dev mode on a real deck showed almost every number in its words typed by hand: 36 typed figures and 53 written sentences on 12 slides. The cause is the presentation skill, not dev mode. Figures that follow the data are an optional edit on one page, the step that writes a slide's words tells the author to type the number, no check catches it, and three limits in the tool force typing even for a willing author. This request makes sourced figures the default when a deck is built, closes the three limits, and proves it by having fresh agents build decks from the skill. The slide-level review flag for dev mode (settled in the same interview) is a separate request, built only after this one.

## What was found (a read of the skill on 2026-11-29)

- Placeholders appear only as one optional worked edit on the change-a-slide page and in one overview line. The build steps never mention them.
- The step where words are written says the add command never writes placeholders and to write each bullet with its number; `add` prints "Facts for the words" for the author to type.
- No check reports a typed figure the slide's own data could supply. The only check is `refill`'s list of typed figures gone stale.
- Nothing asks for a data table that holds every figure the words state.
- A placeholder needs a chart, table or tiles on the same slide; a text or statement slide cannot take data.
- No figure for the difference between two chosen rows, and no format that shows a negative number without its sign.

## Decisions from the interview

| Question | Decision |
| --- | --- |
| Sourced by default | Yes. The step that writes a slide's words lists the figures the slide offers and writes each as a placeholder. Typing a number is the exception, for a figure the data cannot supply |
| A check for typed figures | Yes, as a warning in `build` and `check`, never a stop: a typed number that equals a value the slide's data offers, naming the slide and the placeholder to use |
| Text slides | Yes. A slide with no chart, table or tiles can name a data file so its words follow data |
| Missing figures | Yes to both: the difference between two named rows, and a format that drops the minus sign |
| Order | This request first; the dev mode slide flag after, judged on a deck built this way |
| How it is built | Sub-agents build; fresh sub-agents then build decks from the skill, their feedback is gathered, the skill is tweaked and the decks are regenerated |

## Assumptions

1. A deck with no placeholders builds exactly as before. Nothing existing is rewritten by the tool.
2. `presentation.html` still holds plain figures; placeholders live only in the slide files.
3. The new check is a warning. It never changes an exit code that was 0, and it does not flag years, a number that is not data (a "12" in "12-month"), or a figure the slide's data does not hold.
4. A text slide's data is kept in the slide file like a chart's, names its `data-source`, and is refreshed by `refill`; `show` lists its figures; dev mode's card shows it on the Data line and treats the slide as one with data.
5. A named-row figure picks a row by its label, so it survives a refill that reorders rows; a label that is not in the data is reported by `build` and `check` like any placeholder that cannot be filled.
6. Every figure a deck's words state should sit in a table in the project's `data/` folder that a slide reads; a figure that exists only in a hand-out (an Excel export) gets a table written by the project's script, never by hand. This is an instruction to the author, not something the tool enforces.
7. `add` prints the placeholders ready to paste where it printed facts to type.
8. Instructions stay as terse as the skill's pages are now.
9. Built on a feature branch cut from `feature/dev-mode-review-state`, because the placeholders this extends exist only there.

## The shared interface

- Metrics, added to those `show` lists today: the value of a named row and the difference between two named rows, for any series, with the row's label quoted where it holds spaces. The builder fixes the exact spelling and writes it in `change-a-slide.md`; `show` prints each ready to paste for the rows a slide holds (all values, and differences on request or for small tables).
- Format, added to the deck's number formats: one that prints the size of a number without its sign, combinable with the others (`$short`, `%`, a decimal count).
- Text slide data: `add` (and a command to give an existing slide data) accepts a data file for a slide with no chart spot; the rows are stored in the slide file with their `data-source`.
- Check line, printed by `build` and `check` per slide: the typed figure, the spot it is in, and the placeholder that would produce it.
- Dev mode: a text slide's data-filled figures are calculated figures like any other; nothing else in dev mode changes in this request.

## Tasks

### 1. Build (one builder: the files overlap)

- Goal: the skill writes sourced figures by default, the tool closes the three limits and warns on typed figures.
- Builder: factory-builder (instructions for agents change).
- Owns: `.claude/skills/presentation/` only.
- Done when: `SKILL.md` rules and `add-a-slide.md`'s wording step make placeholders the default and say when typing is allowed; the data-table instruction is in; `add` prints placeholders; named-row value, difference and the sign-dropping format work and are listed by `show`; a text slide takes data, refills, and shows in dev mode; `build` and `check` print the typed-figure warning with no false alarm on the sample deck's years and counts; a deck without placeholders builds byte for byte as before; `sample-project/decks/claims-readout` still builds clean; every reference page that the change makes wrong is corrected.

### 2. Test by building (fresh agents, in parallel, after task 1)

- Goal: find out whether an agent given only the skill produces a deck whose figures follow the data.
- Builders: two `builder-sonnet`, each given the skill's path and a project, nothing about this request's intent beyond "build the deck with the presentation skill".
  - A: rebuild the Client D deck from the trial project's results log and data, into a new deck folder under `test-runs/`.
  - B: a second deck for a different project under `test-runs/`, chosen for having text slides and a comparison.
- Each returns: slides built, figures sourced against typed (from the tool's own check), every place the instructions were unclear or it had to guess, and anything it had to type and why.
- Budget: one build each, one hidden contact sheet each; stop and report.

### 3. Tweak and regenerate

- The feedback goes to the task 1 builder as one fix round. Then two new fresh agents rebuild the same two decks. Regenerated once; anything still wrong after that goes to the requester.
- Measure: typed figures per deck before the request (36 on Client D), after the first build, after the regeneration.

### 4. After

Security review, local commit on the feature branch. Then the dev mode slide flag as its own request.

## What was built

- The step that writes a slide's words, and a rule in the skill, make placeholders the default: every figure, period, window length and month the data defines is a placeholder; a missing figure goes into a table the project's script writes in `data/`, unrounded; a number is typed only when no data can hold it. `add` and `show` print placeholders ready to paste, with formats that keep the data's decimals.
- Spellings: a named row `{row[West]}` (a label with a space, comma or bracket in double quotes), a difference `{diff[West,East]}` and `{diff_pct[West,East]:%}`, the sign dropped with an `abs` prefix (`{latest:abs%.1}`), a decimal count `.1` to `.3`, labels as `month`, `month_long`, `year`. A waterfall's running total is offered as `{base.row[...]}`.
- A slide with no chart or table takes data on `add` (a data file and no chart id) or later with `deck.js data <deck> <slide> --data <file>`; a chart slide can take words data too. Text columns are kept, so a table can hold a period's start and end. Footnotes and hero number spots fill placeholders.
- When a chart's format rounds its stored data, the slide also keeps the exact values and the words read those.
- A table's columns can each have a format.
- Three warnings in `build` and `check`, each in its own list, none able to stop a build or change an exit code: a typed figure the slide's data holds (with the placeholder to use), a number in a chart's own text that is the library sample's or that no data holds, and a file name left in words or a footnote.
- `add` stops on an id already in use; new slides get a plain source-note footnote with no file name; the page says to add the deck's row to the project's map, and the tool no longer mistakes that row for the decks folder.
- Dev mode: a unit typed beside a calculated figure ("%" after, "$" before) is no longer counted as a typed figure.

## How it was tested

Two fresh sonnet builders each built a deck from the skill alone (told only to follow it and report what was unclear), their feedback went into one tweak round of 15 items, and two new fresh builders rebuilt the same decks. Counts read from each deck's dev page, one way:

| | Client D, old deck | Client D, round 1 | Client D, round 2 | National trend, round 1 | National trend, round 2 |
| --- | --- | --- | --- | --- | --- |
| Slides (with data) | 12 (5) | 10 (8) | 10 (9) | 9 (7) | 9 (8) |
| Figures that follow the data | 22 | 66 | 108 | 67 | 88 |
| Typed figures | 36 | 6 | 5 | 15 | 8 |
| of which result figures | 27 | 0 | 0 | 0 | 0 |

What is still typed in round 2: the list numbers 1 to 4 on a closing slide and "12 months". Dev mode does not mark a year or date as typed, so the move of periods from typed to sourced between the rounds does not show in the typed counts. A second fix round fixed two defects round 2 found (a crash in the typed-figure check, the map row) and added the window-length prompt; that round was checked by the builder, not by a third build.

## Known limits and open points

- A plain build of an existing deck is byte for byte the same, but a `refill` on a deck whose chart format rounds its data now adds the exact values to the slide file, and existing decks show the new warnings.
- A chart's own labels follow its data format and can show different decimals from the words.
- Whether a percent column holds 5.68 or 0.0568 is not stated on a page.
- A slide takes one words-data table; a figure from a second table needs it merged in by the script.
- No page says how to change or remove a library chart's sample reference line; the warning only reports it.
- A named row stays that row when the data re-ranks.
- A difference of two percentages prints with "%", with no "points" wording.
- The 24-period limit is a warning no page explains; a table of 10 rows overflows a slide; one table style promises a highlighted row nothing can mark; the screenshot step writes single-slide pictures the skill says never to make. All four predate this request.
- The skill has no rule for a closing slide's open questions that are judgement, not data.

## Settled for the next request (dev mode slide flag, decks only)

Recorded here so it is not lost; not built in this request.

- Sentence colours go on a deck; the slide is what is reviewed, with one tick on its label.
- The label carries the state (red unreviewed, orange reviewed) and is always visible; no border round the slide.
- Calculated figures keep their dotted underline. Typed numbers keep their red underline and background, and turn orange once the slide is reviewed.
- A finding tied to the slide, or a data refill that changes a figure, sends the slide back to unreviewed. Rewording does not.
- Still open: what the top-centre count becomes.
