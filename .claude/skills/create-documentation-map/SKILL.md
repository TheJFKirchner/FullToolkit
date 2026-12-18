---
name: create-documentation-map
description: Build or update a one-page picture of how something fits together - a project, a method, a process, who relies on whom - for a senior reader. The categories are made for each map in an interview, never preset. Started only by the user (`/create-documentation-map`, `/create-documentation-map the reserving method`, `/create-documentation-map what feeds the dashboard`).
disable-model-invocation: true
---

# Create documentation map

One HTML page that opens in a browser with no internet: boxes in named stages, read left to right, joined by lines. It can map anything the user wants to show.

- No preset categories. First learn what the thing is, then make categories that fit it and the relationship the user wants to see.
- You interview, choose what goes on, and write the map file. A script draws the page from it.

`<skill>` = this skill's folder. `<map>` = `<folder>/documentation-map/<name>.json`. The user says where to put it: there. `<folder>`: the folder the user named; none, the project's folder; no project, the folder the session is in. `<name>`: two or three plain words with dashes.

## Steps

1. **Ask**, then **Understand**.
2. **Propose**. Wait for yes.
3. Write `<map>` ("The map file").
4. `python "<skill>/scripts/build_map.py" "<map>"`. It writes the page beside the map file and prints how many columns wide it is, or says what to fix. Over eight columns: shorten the longest chain (merge two steps, or make one a note) and build again.
5. Reply: the page as a link, what it shows in one line, what was left off, and which boxes rest only on the user's word.

## Ask

One message. Only what the user has not said, each with your recommendation.

- What to map, and where it is described: a folder, documents, their own account, or a mix.
- The relationship to show: what relies on what, who hands to whom, what drives the answer.
- What must be on it, and what must stay off.
- Who it is for. Default: the user's manager's manager.

A map of it already exists: "An update".

## Understand

Before you think of a category.

- A document (a README, a plan, a memo): read it yourself.
- Code, a large folder or a very long document: "Readers".
- What nothing written says (which team supplies it, who signs off, why a method was chosen): ask the user, in one second message.
- Still unknown: leave it off and say so. Never draw a guess.

## What to flag

What the user asked for comes first. Then add what the reader would ask about, or need in order to trust the work. Often:

- key methodology
- key steps
- key assumption tables
- key reliances on other teams

A prompt for your thinking, not a list of categories. Skip what this subject does not have.

- The thing being explained (the result, the decision, the hand-out) is a box too: the lines lead to it.
- Leave out, notes included: file names, code, minor steps, routine checks and their tolerances, workarounds, one-off fixes, results, and anything that changes each period (a date, a setting, a current value).
- A step is key when it changes the answer, or hands the work to someone else. A check that only confirms the answer is routine.
- A box: the reader would ask about it by name, or more than one thing depends on it. Anything else worth saying: a note on the box it belongs to.
- An assumption: what it is, what it drives, who owns it. Its value only when it is a settled choice of method.
- 8 to 25 boxes. More: merge, or recommend mapping one part.

## Propose

In chat, before any file is written:

- The title, the reader, and the purpose in a sentence.
- Categories: a table of category, what it marks, the boxes in it. Three to six.
- Stages, left to right. Two to six. Whatever orders this subject: steps, phases, teams, levels of detail.
- Lines: what each kind means. One to three.
- Left off, and why.

Test each category:

- It is in words the reader uses for this subject.
- It marks a difference the reader cares about.
- Every box fits exactly one.
- The whole set would suit any other subject just as well ("Inputs, Steps, Outputs"): too general. Make it again.

## The map file

The example shows the form only. Never borrow its categories, stages or lines.

```json
{
  "title": "How a new cafe opens",
  "for": "Regional director",
  "purpose": "Shows what must be settled before opening day, and who settles it.",
  "stages": ["Choose the site", "Get ready"],
  "categories": [
    {"name": "Sign-off", "means": "Someone outside the team must agree", "shape": "hexagon", "color": "#FDE8D6"},
    {"name": "Our work", "means": "The opening team does it", "shape": "rounded", "color": "#DCEFFC"}
  ],
  "lines": [
    {"name": "holds up", "reverse": "waits on", "style": "solid"}
  ],
  "boxes": [
    {"id": "lease", "name": "Lease signed", "category": "Sign-off", "stage": "Choose the site",
     "says": "The landlord agrees the terms for ten years.",
     "notes": ["Legal reads it first"], "source": "user"},
    {"id": "fit-out", "name": "Kitchen fitted", "category": "Our work", "stage": "Get ready",
     "says": "The kitchen is built to the standard layout.", "source": "docs/opening-plan.md"}
  ],
  "links": [
    {"from": "lease", "to": "fit-out", "line": "holds up"}
  ]
}
```

- `for`: the reader. It guides the wording; never shown on the page.
- `name` of a box: five words at most, as the reader would say it. No two the same.
- `says`: what it is and why it matters, 20 words at most.
- `says`, `notes` and lines hold only what the source or the user said. Never fill in from general knowledge.
- `notes`: up to three short ones, shown when the box is clicked. Leave the field out when there are none.
- `source`: the file or document it came from, or `user`. Kept for updates, never shown on the page.
- A line reads "<from> <name> <to>": "Lease signed holds up Kitchen fitted". `reverse` is the same line read from the other end. Read each line aloud both ways: not a true sentence, use another kind of line or drop it. A box with no line is a question for the user.
- A line stays in its stage or goes to a later one, and never loops back. Work that comes back is a note.
- Inside a stage the script places a box one column after the ones that lead to it. Plan for six columns in all, eight at most: keep chains inside a stage short.
- Plain words throughout: nothing the reader would have to look up.
- Categories: one shape and one light colour each. Shapes: `rounded`, `pill`, `hexagon`, `cylinder`, `folded-sheet`, `grid`. Colours that go together: `#DCEFFC` sky, `#DDF5E6` mint, `#FDF1CF` butter, `#E9E4FB` lavender, `#FCE3E3` blush, `#D5F3EF` aqua, `#FDE8D6` peach.
- `style`: `solid`, `dashed` or `dotted`.

## Readers

Agent tool, `general-purpose`, `model: sonnet`. One per part of the work, all in one message. More than five: say how many and wait for yes.

Prompt: `Read <skill>/reader-brief.md and do what it says. Subject: <what is being mapped>. Look in: <the folder or document>. Wanted: <what the user asked to see>.`

## A correction or an update

- "Rename that box", "that line is wrong", "leave that out": change the map file, build. No readers, no proposal.
- "Update the map": read the map file. One reader checks the boxes against their `source`: prompt as above, with the boxes and sources under `Wanted:`. Ask the user about the ones whose source is `user`. Show what would change, wait for yes, then change the map file and build.
- Never edit the page: the next build replaces it.

## Needs

- Python 3.10 or later; nothing to install.
- A sign-in that allows the `sonnet` model.
