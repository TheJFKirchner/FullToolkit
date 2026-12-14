---
name: create-documentation-map
description: Build or update a one-page picture of how a project fits together - where its data comes from, what is built from it, what people see - for a reader who does not know code. Started only by the user (`/create-documentation-map`, `/create-documentation-map <folder>`, `/create-documentation-map what feeds the dashboard`).
disable-model-invocation: true
---

# Create documentation map

One HTML page that opens in a browser with no internet. A flow read left to right: where the data comes from, what is built from it, what people see. Lines join them.

The reader is senior and does not know code. They want to trust how the work fits together, not learn how it runs.

- A script collects, draws and checks.
- What the project already says about itself is taken as it stands.
- Haiku readers read only the code nothing describes.
- You ask, decide what is shown as what, and correct.
- You open no script, query or data file. You read what the script prints, the choices file, the words file, and a document `look` names (a README, a plan, a map, an index, refresh steps).

`<skill>` = this skill's folder. `<map>` = `<folder>/documentation-map/<name>.json`, the map file kept beside the page. Every path in a command: full, in quotes.

| To do this | Run |
| --- | --- |
| See what a folder holds. Saves nothing | `python <skill>/scripts/docmap.py look "<folder>"` |
| Start a map | `python <skill>/scripts/docmap.py start "<folder>" --name <name>` |
| Build it, or update it | `python <skill>/scripts/docmap.py build "<map>"` |
| Write the choices file out again | `python <skill>/scripts/docmap.py choices "<map>"` |
| Finish | `python <skill>/scripts/docmap.py finish "<map>"` |

## Ask

One message, after `look`. Only what the user has not said.

- Which part. Name what `look` found, so they pick from real names:
  - everything, or
  - one thing and what feeds it ("what feeds the Excel pack"), or
  - one thing and where it goes ("where does the claims file end up").
- The title, and who the page is for. Suggest both.
- What the project is for, in a sentence, when no document `look` names says it.
- Copies and trial versions of a thing: recommend leaving them off.
- More than about 30 things to show: recommend one part.
- A map of that part already exists: say so, and update it ("An update").

## Steps

1. `look`. The folder is the project: the smallest folder that holds all of the work. The user named a project, or a part inside one ("the Excel file in client-d"): that project's folder. None named: the folder the session is in.
2. Ask.
3. `start`. `<name>`: two or three plain words for the part, with dashes (`whole-project`, `claims-dashboard`). It writes the choices file and prints where.
4. Read the choices file and set it ("The choices file"): the title, who it is for, the purpose, the part to show. Check every output, every kind and what is ignored. Then "Documentation first".
5. `build`. It lists the readers to send, or writes the page.
   - Readers to send: send them ("Readers"), then `build` again.
   - Repeat until it writes the page.
6. Read what `build` prints.
   - A failed check: fix it in the choices file, `build` again.
   - Not placed, and it belongs on the map: `build` says why. A wrong `what`, `kind` or `ignore` is yours to fix. A reader's doubt is not: leave it off.
   - Two rounds of fixes at most; then tell the user what still fails.
   - An output that still cannot be placed: ask the user. Leave it off (`what: skip`), or stop there.
7. The checks pass and `build` says wording waits for a check: send one word check ("Readers"). Then write the rewording file `build` named, and `build` again.
   - Each change that keeps the meaning: its line, as the reader gave it. Over a limit (five words for a name, 20 for a sentence): shorten it first.
   - Nothing to change: the one line `all clear`.
   - The word check failed twice: the one line `not checked`, and say so in your reply.
8. `finish`. Reply: the page as a link, what it shows in one line, what was left off and why, each doubt a reader had, what came from documentation and was not checked against the code, and on an update what changed.
   - Say only what `build` and `finish` printed. Never describe a file you did not see.

## Documentation first

What the project says about itself wins over a reader. Never send a reader to confirm it.

- The script takes for itself: a code file's top comment that says what it reads and writes, and an output's own map or settings file that names what it takes in. `build` lists these as settled.
- Yours: a document `look` names that says what feeds what. Read it. Each link it states goes in `links`; each code file or output it settles goes in `documented`. Only what it says outright, nothing inferred.
- A reader goes only to what is left.
- A settled thing's `name` and `says`: the document's own words for it. None: the script's plain default stands.
- The user says "check it against the code": `python <skill>/scripts/docmap.py build "<map>" --read-all`. Every file gets a reader, the code wins, and `build` lists where the two differ. Pass that on.

## The choices file

`start` fills it with its best guess. Change what is wrong. Whatever you change is kept through every later update.

`build` writes it afresh: read it again before each change.

| Field | Set it to |
| --- | --- |
| `title`, `for` | As agreed with the user |
| `purpose` | One plain sentence, 20 words at most: what the project is for. From the user or a document, never a guess. The script writes the rest of the words at the top, and each output's "what feeds this", from the map |
| `show` | `everything`, or a list of the paths of the things the user named, as `things` gives them. Each brings what feeds it and what it feeds |
| `things` | One entry per thing that could be a box. See below |
| `kinds` | Each kind's shape and colour |
| `links` | `add` and `remove`, each a list of `[from, to]` pairs, by path or by box name: a line the script missed, or one that is wrong. Only what a document or the user says |
| `documented` | Code files and output folders whose links a document gives. No reader goes to them |
| `ignore` | Folders and files that are no part of the work: old copies, scratch, tests |

A thing:

- `what`: `source` (where data starts), `built` (a data file the project makes), `output` (what people see), `skip` (no part of the work: it and its lines go).
- An output is one box. Mark its folder `output` and everything inside is hidden.
- `kind`: what this reader would call it ("Database table", "File from finance", "Prepared data", "Dashboard", "Excel pack"). Yours to choose, folder by folder. Three to seven kinds on a page.
- `name`: five words at most, as the reader would say it. Never a file name. No two boxes share one.
- `says`: one sentence, 20 words at most. What it is. Never how the code works.
- `show`: `auto`, `yes` or `no`. On `auto` the script leaves out a file that exists only on the way to another file, and shows a set of alike files as one stack. On `no` the box is hidden and its lines pass through.

A kind:

- One shape and one light colour, the same everywhere on the page. No two kinds alike.
- Any colour. The shapes on offer, and colours that go together, are listed in the choices file.

The readers fill `name` and `says`; for a settled thing the script does. Change one only to the words the user or a document uses for that thing, or to fix a failed check. Never describe a thing from its file name alone.

## Readers

Plain Haiku agents: the Agent tool, `general-purpose`, `model: haiku`.

- One reader per prompt `build` prints. Send each prompt as it is. All in one message.
- More than 20: say how many and wait for yes.
- `build` says a reader left no answer: send that prompt once more. Still none: leave it.
- A reader replies `stuck`: leave it. `build` lists that file as not placed.
- The word check: one reader. Prompt: `Read <skill>/word-check-brief.md and do what it says. Words file: <the file build named>.`
- Never read a file for a reader. Never write or change a reader's answer, or the words file.

## A correction

"Rename that box", "that sentence is wrong", "that line is wrong", "leave that out":

1. `choices`, then change it in the choices file.
2. `build`, then `finish`. No readers.

## An update

"Update the map", or the part asked for already has a map:

1. `build`. Only what is new or changed, and not settled by documentation, gets a reader. Nothing changed: no reader runs.
2. Steps 5 to 8. `build` prints what was added, removed and reworded: pass that on.

## Rules

- Files, never data: no figures, no rows, no findings.
- No file name, command or code word on the page.
- Nothing in the folder changes except its `documentation-map/` folder. After `finish` it holds the page and the map file, nothing else.
- Never edit the page or the map file. The page is rebuilt from the map file.
- A thing the map cannot place is left off and listed to the user. Never drawn on a guess.

## Needs

- Python 3.10 or later; nothing to install.
- A sign-in that allows the `haiku` model.
