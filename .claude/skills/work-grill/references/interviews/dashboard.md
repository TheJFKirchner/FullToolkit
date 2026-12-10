# Interview: a dashboard

The whole interview for a dashboard, new or changed. The `dashboard` skill is not needed for it: its main page is a map for the builder.

## Read first

- The dashboard exists: `page-map.json` in its folder (the project's map names the folder). It lists the tabs, each tab's sections in order, the table each draws, the filters and where each applies, and each section's one-line purpose.
- Nothing else. No reference page, no script, no visual file.

## Clear requests

- The user is specific (these five graphs, this wording, this place): do it.
- No pushback. No alternatives. No extra options.

## Ask only what is not obvious

- Where it goes: which tab, and where in the order.
- Which filters reach it, and any it must ignore.
- Which piece is meant, when the request could name two.
- What it draws on, when the request does not say: a loaded table, a new input, a file handed over.
- Its words: say the default, never ask it. Text goes with it, filled from the data, no commentary.
  - Ask only what it should highlight, when the request does not say.
  - The request mentions commentary or a judgement: the `commentary` skill. Ask who writes it (agent or user) and what it is about. Kept per version.

## A new dashboard, a new tab, or a new kind of content

Not for a change to what is already there.

- The question each tab answers. One question a tab.
- The storyline: one line per section, what it shows and why it is there. Two sentences at most. Wait for yes.
- Each filter: its column, where it applies (the dashboard, one tab, one section), and any section that must ignore it.
- Its units, for example: $ and $K/$M; trends in % to one decimal.
- How often the data is pulled again, and what the person supplies each time.

## A new filter: fast or slow

- Fast: narrows the data already loaded, on each click. The default.
- Slow: each value needs its own pull (a "data as of" date, a population queried again). Each value is pulled ahead of time and kept; the reader switches between them.
- Which it is: the loaded data can hold every value and stay small: fast. Otherwise slow.
- Ask for each slow filter:
  - Is it the version? One at most. Its values name the dashboard's versions, and commentary is kept per value.
  - How many values are kept. Never assume twelve, never assume monthly.
  - Whether past values are pulled at the first build, and how far back.
- Fewest slow filters: two make one saved copy per combination.

## Say, never ask

- Every chart, table and figure is worked out from the loaded data. Nothing is typed.
- An input that does not exist yet (a file, a pull): its own brief item, first.
- Told "just do it": list what you assumed.

## The brief

- The skill the builder uses: `dashboard`; and `design-plus` when a library piece is wanted.
- What is wanted and where it goes. The storyline and the filters as agreed, word for word.
- A library visual the user named: its id, nothing more. None named: the builder picks.
- Never section ids, file names, or how to build it: the builder names them and reports what it added and where.
- A change to the data, then the sections, then the look: in that order, one builder at a time.
