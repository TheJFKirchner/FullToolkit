# Change a slide

## Find it

- `python tool/status.py`: each slide's number, id, section, file, figure and purpose.
- A slide named by id (`S5`): its file is `slides/<section>/S5-*.jsx`. Named by its number on screen: its place in the map; match on the id when the two disagree, and say so.
- Say in one line what the slide is now, before changing it.

## Edits

| Change | Where |
| --- | --- |
| A headline, a bullet, the footnote, the speaker's note | the slide's file |
| A sentence needs a number the figure lacks | the figure: the deck's own, in `tables/`. A borrowed one: a figure of the deck's own beside it, unless your brief covers the other output |
| The number is wrong | where it is worked out: the deck's table file, or `not done:` naming the report or dashboard it is borrowed from |
| The chart's kind or look | the chart's block in the slide's file |
| Which figure it shows, or the filter choices | its line in the map, and the names the file reads from `data` |
| A build step, a motion, its transition | `look-and-motion.md` |

- A borrowed figure changes when its report or dashboard is refreshed: the deck shows it at its next build.

## Another library piece in its place

- Replace the layout function, the chart's block or the copied component: `add-a-slide.md`, "A library piece".
- Keep the slide's id, file name and words unless the brief says otherwise.

## Move, reorder, remove

- Reorder: move its line in the map.
- To another section: change its `section`, and move its file to that section's folder. The id and the file name stay.
- Remove: delete its line and its file. Its id is never used again. A figure of the deck's own that nothing reads: delete it.
- Never renumber.

## New data

- The deck's own tables: `python refresh.py`.
- Borrowed figures: that output's refresh steps first, then `python tool/build.py` here.
- A new version's commentary: `"version"` in the map, after the commentary skill has made its words file.

## Then

- `python tool/check.py`.
- Your reply: what the slide was, what it is now, and any headline figure that moved.
