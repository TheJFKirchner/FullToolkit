---
name: deck
description: The interview for a slide deck, new or changed - what to read first and what to ask. Loaded during an interview, once the work is known to be a deck. Not for a tiny change, which goes straight to a builder.
---

# Interview: a deck

The whole interview for a slide deck, new or changed. How one is built is the builder's to read, never yours.

## Read first

- The deck exists: `deck.json` in its folder (the project's map names the folder). It lists the slides in order with their ids, each one's section of the deck, the figure it shows and where that figure comes from, and its one-line purpose.
- A slide will show figures from the project's report or dashboard: that output's map too (`report.json`, `dashboard.json`), for the figures it already has.
- How one is built: `.claude/reference/deck/index.md`. The builder's page. Yours only in live mode.
- Nothing else. No script, no slide file.

## Clear requests

- The user is specific (these five slides, this wording, this place): do it.
- No pushback. No alternatives. No extra options.

## Ask only what is not obvious

- Where it goes: which section of the deck, and where in the order.
- Which piece is meant, when the request could name two. A slide named by its id (`S5`) is clear.
- What each new slide shows, when the request does not say.
- Its words: say the default, never ask it. Text goes with it, its figures worked out from the data, no commentary.
  - Ask only what it should highlight, when the request does not say.
- "Commentary", as the user says it, is one of two things. Tell which before anything is planned:
  - The data can fill it: a largest, a rank, a change, a share ("the state with the highest claims is X"). A sentence on the slide, filled from the data. The builder writes it. No `commentary` skill.
  - Only judgement can write it: why it moved, what it means, what to do about it. The `commentary` skill.
  - Not clear which: ask, recommending the filled sentence.

## New analysis

For anything the deck, or an output it borrows from, does not already work out: a comparison, a ranking, a model. Ask only what the request, the plan and the wiki leave open.

- What data it uses. Data the project lacks is its own brief item, first.
- Its assumptions: a threshold, a method, a model's settings. Each one agreed is a Choice.
- What it says when there is too little data to answer from.

## A new deck, or a new kind of content in one

Not for a change to what is already there.

- The audience, and the one message.
- What the deck is for: a decision, agreement or a discussion. The last slide asks for it.
- Presented live (few words, strong visuals) or sent to be read (the slides carry the whole argument). One use.
- The shape: the main message first, then the slides that support it, then what is asked. One message per slide.
- The storyline: one line per slide, in order, what it shows and why it is there. Two sentences at most. Wait for yes.

## Say, never ask

- Every chart, table and figure is worked out from the data. Nothing is typed.
- First choice for a slide's figure: one the project's report or dashboard already has, so the slide and that output can never disagree. A dashboard's figure: also the filter choices the slide shows it at.
- A figure nobody has yet (the three largest months, a share): the builder adds it to the deck's own analysis scripts. No other output is changed for a deck unless the user asks.
- A wrong number is never fixed in a slide: it is fixed where it is worked out, then the deck is built again.
- A long deck gets a divider slide per section. A short one needs no introduction.
- Told "just do it": list what you assumed.

## The brief

- What is wanted and where it goes. The storyline as agreed, word for word. Live or read.
- Per new slide: what it shows, and the output it borrows from when there is one.
- A library slide or visual the user named: its id, nothing more. None named: the builder picks.
- An existing slide: its id. Never a new slide's id, a file name, or how to build it: the builder names them and reports what it added and where.
- One builder at a time. A change to the data is its own step, first, with its refresh.
