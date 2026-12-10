# Older decks

Needs no other page. `<skill>` = `.claude/skills/presentation`. Run every command from the deck's folder.
First, the tool: copy `deck.js`, `screenshot.js` and `support/tool/` from `<skill>/starter-deck/` into the deck's folder. An older deck holds no copy.
Not yet brought up to date: `convert` ends with one file per slide (`<slide>.html`, `<slide>.visual.js`). Today's tool reads grouped files. After `convert`, each slide still has to become a block in its group's words file and each visual a block in its visuals file (`deck-basics.md`, "A words file", "A visuals file").

Every older form is put right by one command, which says what it changed and what is left:

```
node deck.js convert
```

## The older form

A picture that names its own table (`const file = "data/paid_by_type.csv";`), or a sentence with a figure written `{largest:$short}`. `build` and `check` stop and name the command.

What `convert` does:

- Moves each picture's table into the map, `slides/page-map.json`, under `draws`, and sets the picture's `const file = "rows";`.
- Rewrites every figure in the words as `{name|format}`, so that it prints the same text as before.
- Carries every tick in `slides/dev-checked.json` to the rewritten sentence.
- Builds the deck.
- Run again: "Nothing to convert".

### The rule

- The reader sees no difference: every slide reads and looks as before.
- Nothing is reworded, restyled or corrected on the way. A fault you notice goes in your reply, not into the files.

### Before a builder starts

For the main conversation.

- One `builder-sonnet`. Its brief: the deck folder, this page, and a temporary folder outside the project.
- The tables the deck reads must build as they are: a report it reads is converted first, if it is in an older form itself.
- Afterwards: the project map's row for the deck, and the project's `index.md`.

### Steps

1. Record what it shows now. Copy the deck's `presentation.html` as it is, without building, to `<temp>/before.html`. Write `<temp>/samepage.py`:
   ```python
   import json, re, sys
   def page(f):
       t = open(f, encoding="utf-8").read()
       rows = [list(json.loads(x).values()) for x in re.findall(r'data-rows>(.*?)</script>', t, re.S)]
       text = re.sub(r"<[^>]+>", " ", re.sub(r"<(script|style)\b.*?</\1>", " ", t, flags=re.S))
       return rows, " ".join(text.split())
   a, b = page(sys.argv[1]), page(sys.argv[2])
   print("data the same:", a[0] == b[0], "| words the same:", a[1] == b[1])
   ```
   - A table the deck reads is newer than that `presentation.html`: its figures will differ for that reason. Say so in your reply.
2. Convert: `node deck.js convert`. Read what it prints:
   - `Moved N visual sources into slides/page-map.json "draws":`, one line a visual.
   - `Rewrote N placeholders as {name|format} (the same text on the page):`, each as `old -> new`.
   - `Ticks: N ticked sentences with a rewritten figure, ticked under the new words; every other tick is unchanged.`
   - `Left to do by hand:` nothing, or a list.
   - Then the build's own warnings (a typed figure, no purpose, white space). They were there before: list them in your reply, fix none.
   - It stops, changing nothing, on a figure written a way it does not know. Report that line; change nothing yourself.
3. Left by hand. One case: a slide draws a report's or a dashboard's table, and its sentence uses a total, an average, a count, a change or a difference that the table does not return. The deck no longer works those out on such a table: its own would be wrong for a rate.
   - The figure belongs in the table. Not yours to add: name the slide, the placeholder and the table in your reply.
   - Never type the number, and never point the slide at another table to get round it.
4. Prove it.
   ```
   node deck.js check
   python <temp>/samepage.py <temp>/before.html presentation.html
   ```
   - `check`: no problem, but for a placeholder left by hand in step 3. Warnings do not count.
   - `samepage.py` prints `data the same: True | words the same: True`. Not the same: find the slide; step 1's and step 3's cases are the only differences that may stay, and you name them.
   - The contact sheet once: `node screenshot.js`. Every slide drew.
5. `rerun-steps.md`: a line that says a table is set in a visual's `const file` now says the map's `draws`. A line that only says which tables the deck reads stays. Nothing else in it changes.

### What it rewrites

| Older | Now |
| --- | --- |
| `{x:$short}`, `{x:short}` | `{x|$abbr}`, `{x|abbr}` |
| `{x:$,}` | `{x|$amount}` |
| `{x:$0}`, `{x:0}` | `{x|$,}`, `{x|,.0}` |
| `{x:,}`, `{x:none}` | `{x|,}` |
| `{x:%}` | `{x|percent}` |
| decimals: `.1` after a format | `:1` after it; after `,` or `$,`, `.1` |
| `abs` before a format | `abs-` before it |
| a label: `{x_label}`, `:month`, `:month_long`, `:year` | `{x_label|name}`, `|month`, `|month_long`, `|year` |

- These formats exist so a converted deck reads as it did. New words use the formats on the topics page.

### Reply

- What `convert` printed: how many sources it moved, how many placeholders it rewrote, how many ticks it carried, and the list left by hand.
- Step 4's result: `check`, what `samepage.py` printed, and whether every slide drew.
- Any figure that differs and why.

## Earlier layout

Files loose in the deck folder (`page-map.json`, `theme.css`, `host-tools/` at its root). Every command stops and names `convert`.

- Moves the map, commentary and checked-text files into `slides/`; the look files and `motion/` into `support/`; the shared files into `support/engine/`.
- Points the map's theme, font and card frame lines at `support/`.
- Never overwrites: a place already taken stops it and names the file.

## Old form

`build` stops on a slide holding any of these and names `convert`:

- No `page-map.json`: the deck is in old form (its slide order is the numbers in the file names).
- Data copied into the slide: `data-source`, `data-cols`, chart JSON with `"col"`.
- A static chart (`data-echart`) or a typed table (`<table data-spot="table">`): a library slide from before visual boxes.

What `convert` does:

- Copied data: each chart, table, hero card or animated chart is added again from the library by its `data-item` id, with the columns and format the slide recorded: `slides/<file name>.visual.js` (the slide's own file name, number included), the spot now `<div data-item=... data-visual-file="<file name>.visual.js">`.
- The source becomes a `draws` line, written from the project folder (`../../data/x.csv` becomes `data/x.csv`; a report, `reports/<report>::<section>::<table>`).
- A static chart or typed table: the library slide's current box for that spot, with a `MANUAL:` line. Name its table in the map and its columns there, or copy another library item over the file.
- The old block is kept as `<file name>.visual.old.txt`; build lists it until deleted. Redo hand edits (names, colours, highlights) in the new script.
- Old `data-shape` or `data-calc` that changed the rows: a `MANUAL:` line in the header; do that where the table is written.
- No library id, no library box for the spot, or the library cannot fill it: a stub script with a `MANUAL:` line.
- Data for the words becomes `<div data-words data-file data-columns hidden></div>` (one from the first rewrite, with `data-cols`, gets `data-columns`).
- Placeholders in the words give the same figures as before.
- Writes `slides/page-map.json` from the file names, in their order. The names are kept, numbers included; nothing is renamed.
- Then `check` and the contact sheet.

## No slides/ folder

Decks made before slides were separate files: `presentation.html` and `styles.css` only.

- Opening, sending, `check` and `screenshot.js` work.
- `convert` and `build` stop.
- Edit a slide in `presentation.html` between `<!-- SLIDES:START -->` and `<!-- SLIDES:END -->`, never below. To work on it slide by slide: a new deck, and the slides added again.
