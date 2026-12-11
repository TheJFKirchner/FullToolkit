# Interview: a dashboard

The whole interview for a dashboard, new or changed. The `dashboard` skill is not needed for it: its main page is a map for the builder.

## Read first

- The dashboard exists: `dashboard.json` in its folder (the project's map names the folder). It lists the tabs, each tab's sections in order with their ids, the figure each shows, each section's one-line purpose, and the filters.
- Nothing else. No reference page, no script, no section file.

## Clear requests

- The user is specific (these five graphs, this wording, this place): do it.
- No pushback. No alternatives. No extra options.

## Ask only what is not obvious

- Where it goes: which tab, and where in the order.
- Which piece is meant, when the request could name two. A section named by its id (`S5`) is clear.
- What it draws on, when the request does not say: data the dashboard already has, a new input, a file handed over.
- Its words: say the default, never ask it. Sentences go with it, their figures worked out from the data, no commentary.
  - Ask only what it should highlight, when the request does not say.
  - The request mentions commentary or a judgement: the `commentary` skill. Ask who writes it (agent or user) and what it is about.

## A new dashboard, a new tab, or a new kind of content

Not for a change to what is already there.

- The question each tab answers. One question a tab.
- The storyline: one line per section, what it shows and why it is there. Two sentences at most. Wait for yes.
- Its units, for example: $ and $K/$M; trends in % to one decimal.
- How often the data is refreshed, and what the person supplies each time.

## A new filter

- Its column, and its control: one value, several, or a period.
- Where it opens: on all, or on its latest value.
- Every filter is on the whole dashboard, and every figure is worked out again under it: totals, averages, medians, a top three.
- A section whose data lacks the filter's column does not change and says so on the page. Ask whether those sections should follow it: the builder then adds the column to their data.
- Commentary that changes with a filter (a month, a "data as of" value): which filter. One at most. No commentary shows while that filter is on all.

## Say, never ask

- Every chart, table and figure is worked out from the data. Nothing is typed.
- An input that does not exist yet (a file, a pull): its own brief item, first.
- Told "just do it": list what you assumed.

## The brief

- The skill the builder uses: `dashboard`; and `design-plus` when a library piece is wanted.
- What is wanted and where it goes. The storyline and the filters as agreed, word for word.
- A library visual the user named: its id, nothing more. None named: the builder picks.
- An existing section: its id. Never a new section's id, a file name, or how to build it: the builder names them and reports what it added and where.
- A change to the data, then the sections, then the look: in that order, one builder at a time.
