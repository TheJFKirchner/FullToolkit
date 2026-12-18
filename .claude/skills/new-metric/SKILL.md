---
name: new-metric
description: Define a metric in the wiki, or settle going on without one - asks the few things any metric needs, shows the page, and has it written on the user's yes. Use when a request needs a metric the wiki has no page for (a `no page` or `no metric page` reply), or the user asks to define, convert or change one ("/new-metric generic dispensing rate", "define it", "add a metric for ...").
---

# New metric

A metric page holds only what the user said. Never made unasked, never filled with a guess.

## Does it need a page

- Yes: a rate, a ratio, an estimate, or a measure with a business name that two people could work out differently.
- No: a plain sum or count. Go on, and state its basis.
- A metric that has a page, with another filter, period or basis: a version of it, not a new metric. Say so. A lasting one: a Facts line, `(page: <metric>)`.
- A change over time in any metric: the trend metric's page and that metric's page. Never a trend page per metric.

Specific enough: one formula that gives one number. "Cost performance" is not. Say why, suggest two or three that are, and make nothing until the user picks one.

## Steps

1. **Look.** The user started this: one `reader` on the `metrics/` folder of both wikis: "Is there a page for <name>, or one that measures the same thing under another name?" A `no page` reply brought you here: skip this.
2. **Define it, or go on?** A request met the gap: always the first question, "The wiki has no page for <name>. Define it now, or go on with a one-off marked unvalidated?" Step 3's questions go in the same round, as do an interview's.
   - Define it: steps 3 to 6, then back to the request.
   - Go on: ask for the formula if it was not given. A Choice: `<metric>: <formula>, from <source>. One-off, unvalidated.` And a Gaps line. Never asked again in this project.
3. **Ask** only what the user did not say, in one round:
   - What it measures.
   - The formula.
   - Where the data comes from.
   - Who decided it.
   - Whether it can be worked out more than one way: which ways, which is the default, and which is for whom. "Only one way" is an answer, never your assumption: always ask. A way that is a methodology (paid, statutory) is named as one.
4. **Draft** the page in the chat, under the headings of the wiki's `metric.md` template. Wait for yes.
   - Every line comes from the user's words or an answer they said yes to. Never a pitfall, a use or an audience worked out from the formula.
   - A heading the user gave nothing for: the heading alone. No "None noted".
   - An answer the user does not have: left blank, and the description starts `Draft: `. Its numbers stay unvalidated.
5. **Write.** One `brain-filer`: "A metric page: new", with the draft word for word, who decided it and the date, both wikis' paths and the templates folder.
   - Then `python "<workspace root>/brain/scripts/wiki_index.py" "<personal wiki>"`.
   - No Facts line for what the page now holds.
   - In a project: add the page to its `braincite.md`, under Personal.
6. **Tell the user** where the page is, and that `/brain-promote` shares it with the team. Go on with the request.

## An existing page

Only when the user asks for that very thing. Never offered.

| Asked for | Read |
| --- | --- |
| Put an older metric page into today's form | `references/converting.md` |
| Change an agreed definition | `references/changing.md` |

Both work on a copy: `<personal wiki>/brain-work/drafts/<name>.md`.

1. One `brain-filer` makes the copy and changes only that.
2. Give the user the copy's path and what the filer reported. Wait for yes. A team page: say that it is the team's, and that the yes changes it for everyone.
3. On yes, copy it over the page with a copy command, delete the copy, and rebuild that wiki's index.

Never open a wiki page, the copy included.
