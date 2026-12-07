# The design library (`design-library.html`)

Title: **The design library**

Opening paragraph:

The design library is a folder of charts, tables, headline cards, slides and page parts that already work. I set it up so that nobody, and no assistant, starts a report from a blank page, and so that you can see what a visual will look like before anything is built. When Cosmo builds something, it takes visuals off this shelf and fills them with your data.
What you see here is a sample library: mine. Treat it as a starting point, not a standard. You can add your own visuals, add your own themes, and change anything in it however you like. What matters is that it gives your workers one usable place to pull from, which makes it far easier for them to design a deliverable for you.

## The shelf, in your own formatting

Each item is one small file with a picture and a short id. Some are plain: a bar chart, a table. Many are not, and those are the ones worth having ready-made, because they are the ones that take an afternoon to get right from scratch.

The library's main job is to let you look before you build. Its gallery shows every item, and you can switch the whole gallery to any theme and card style, so you see each visual in the formatting your report will actually use. You choose by looking at the real thing, not by imagining it from a description. Try it on the items below.

If you would rather describe what you want to show, a design worker reads the library's list and suggests which items fit, and says plainly what the shelf does not have, so you find out before the build and not after.

REAL (the page's one and only block of examples): a single switcher holding eight to ten actual library items, all restyled together by one row of theme buttons and one row of card-style buttons placed above them (and kept in view while scrolling through the items, if that is simple to do).
- Items: the involved ones already chosen for the page (HC-09 card-row-basis, CT-42 waterfall-bridge, CT-08 dumbbell, CT-20 target-band-lines, LY-15 note-beside-chart, TB-04 experience-contribution, TB-01 ledger-meters, CT-22 plan-drift-steps, CT-30 rolling-12-panels), plus two new ones: one slide (pick a good-looking one from the library's slides) and one striking headline card (the most impressive hero card on the shelf, not a plain tile). Drop HC-01 plan-tiles if the new headline card makes it redundant. No plain bar, plain line or plain table.
- Each at the full width of the examples column and its designed size, with its real name and id under it, labels not overlapping.
- Themes: the four brand themes TH-04 to TH-07 under their real names, opening on the first. Card styles: CF-01, CF-03, CF-11. Theme buttons restyle every item; card-style buttons restyle the headline cards and tables.
- Live renders, as now.
Caption: "Items from the library, previewed the way the gallery does it: pick a theme and a card style, and see the real thing. Themes restyle everything; card styles apply to headline cards and tables. Sample data."

There is no second set of examples anywhere else on the page.

## What it saves

The real saving is not the drawing. It is the testing.

A chart written from scratch has to be checked every time. Does it render at all? Do the labels fit? Does it hold up at this size, in this theme, with these columns? That checking is slow, and it is where an assistant burns most of its effort. Every item on the shelf has been through it already.

- **It is known to work.** Each item was built for real work, looked at, and saved.
- **It is already formatted.** Spacing, labels, colours and fonts come from the theme, so it matches everything around it without adjustment.
- **It says what it needs.** Each item lists the columns it takes and which are required, so you know before adding it whether your data fits.
- **It looks the same everywhere.** The same item drops into a report, a slide or a dashboard.

So neither you nor the assistant spends time finding out whether a visual will work. It copies one that does.

## How it grows

When a visual goes into your project it is copied, not linked. Your project owns its copy, so the shelf can change as much as it likes and a report you finished in March still opens exactly as it did in March. And when you end up with a visual you like, you say "save that": a design worker tidies it and puts it on the shelf with a picture and an id, ready for the next person.

The library in this repo is my seed library. Today it holds 181 items: 47 slides, 43 charts, 24 headline cards, 9 tables, 6 animated charts, 6 text boxes, 10 controls, 6 page headers, 2 navigation styles, 1 page layout, 4 motions, 7 themes, 6 font sets and 10 card styles. Everyone gets it as a starting point. It is yours to add to, edit, and put your own touch on.

## Key files

| File | What it does |
| --- | --- |
| `design-library/` | The shelf itself: one small file per visual |
| `design-library/support/index.md` | The list of everything on the shelf, which is all the assistant reads when choosing |
| `design-library/gallery.html` | The page of pictures you browse, in any theme |
| `design-advisor` | The worker that suggests which visuals fit what you want to show |
| `design-librarian` | The worker that saves a visual you like back to the shelf |
