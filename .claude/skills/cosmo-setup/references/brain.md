# The brain

Where the wikis go, what goes in them, and setting them up. Formats: `starter-files.md`.

## 1. Where

- The user's file has `## Wikis` lines already: say what is set and ask what changes.
- Ask:
  - Where the personal wiki goes. Always needed.
  - Whether there is a team wiki, and where. None is fine.
- **A team wiki that exists already** (the folder holds a `folders.md`, a `rules.md` or pages; an empty folder is a new one): point at it. Create nothing in it and change nothing in it. Read its `folders.md`, `tags.md` and the names of its templates; the personal wiki follows them.
  - It has no `folders.md`: the personal wiki's folders come from the interview.
  - Its templates lack one of the six (step 3): the templates folder is the personal wiki's `templates/`. Copy the team's templates there unchanged, add the missing ones, and tell the user which the team wiki lacks.
  - The user asks for a change to it by name (a folder line, a template): show the difference and ask. Nothing else in it changes.
- Templates folder: the team wiki's `templates/` when there is a team wiki, else the personal wiki's. The user may name another.

## 2. The work

Ask until you could describe their week. More than one round is normal. Start from what `local-file.md` learned; never ask it again.

- Whether the work is cyclical: what repeats each month, quarter or year, and what changes from one round to the next.
- Data:
  - Each database they use: its real name, and what it covers in plain words.
  - The tables they use most in each, and what each is for.
  - The kinds of information those hold (claims, membership), and which kinds come from more than one source.
- The metrics they calculate or report, and which are easiest to get wrong.
- What they look up most, and what a typical page would be about.
- A wiki that has pages already: run `python "<workspace root>/brain/scripts/wiki_index.py" "<wiki>"` and read its `brain-work/index.md` (names and descriptions; open no page).

## 3. Propose

Part of the one proposal (`SKILL.md`, step 4).

- **Folders**: `data/`, `metrics/`, `projects/` and `concepts/`. That is a complete first setup.
  - More only when the user asks for one. Never offer or suggest one unasked, whatever their role. Asked: take its line from "Example folders" when one fits.
  - Say once that folders can be added later by asking, and that the filer reports when pages pile up on one subject.
- **Data**: each database as its plain-words folder name beside its real name, and the hubs to start with (one per kind of information that has more than one source). You suggest each plain name from what the database covers; the user confirms or renames it here.
- **Templates**: `project`, `database`, `table`, `hub`, `metric`, `concept`. More only when the user asks for a kind of page, or for a folder whose pages need one; take it from "Example templates" when one fits; each as its list of headings. Never offered unasked.
- **Tags**: subjects only (the kinds of information, lines of business, cycles). Never a kind of statement.
- **Existing pages**: where each would move, `<page> -> <folder>`. A page that fits nowhere stays at the top level.
- **An existing `rules.md` or `tags.md`**: the starter lines it lacks, as additions for the user to approve. Tags that name a kind of statement: suggest subject tags beside them; remove nothing.
- An existing team wiki: propose nothing for it. Show its folders and templates as what the personal wiki will follow.

Three different things; never mix them:

- A **folder** says where pages sit.
- A **template** says what headings a page has. It never decides the folder.
- A **subfolder** is for one named thing that will have many pages. Never by default, except `data/`.

### Example folders

For when the user asks for one. Never a default, never offered unasked.

| Folder | What belongs in it |
| --- | --- |
| `methodologies` | How a calculation or analysis is done, step by step |
| `reports` | Recurring reports: what each shows, who gets it, when |
| `regulations` | Filings, rules and their deadlines |
| `products` | Plan designs and what distinguishes them |
| `assumptions` | Factors in use, who set them and when |
| `reserving` | Reserve cycles, methods and what changed between them |
| `processes` | Recurring routines: steps, order, owners |
| `systems` | Source systems and platforms: what each holds and feeds |
| `forecasts` | Budgets and forecasts: basis, cycle, what was assumed |

### Example templates

Each also gets `## How it fits`, then `## Conflicts`.

| Template | Headings | Usually sits in |
| --- | --- | --- |
| `methodology` | Purpose, Steps, Inputs, Checks, When not to use | `methodologies` |
| `report` | What it shows, Audience, Schedule, Sources, Known quirks | `reports` |
| `regulation` | What it requires, Who it applies to, Deadlines, What we do | `regulations` |
| `assumption` | Value in use, Basis, Who set it and when, Review cycle | `assumptions` |
| `process` | Purpose, Steps, Timing, Owners, What goes wrong | `processes` |
| `system` | What it holds, What it feeds, Refresh, Known issues | `systems` |
| `vendor` | What they send, When, Format, Known issues | `systems` |
| `decision` | What was decided, Why, Who and when, What it replaced | where its subject lives |
| `model` | Purpose, Inputs, Versions, Limits | `methodologies` or `forecasts` |

### Example subfolders

Written into the folder's line in `folders.md` ("one subfolder per ...").

- `data`: one subfolder per database. Always.
- `reports`: one subfolder per report, once a report has five pages.
- `regulations`: one subfolder per regulator, when the user works across several.
- `products`: one subfolder per line of business, when products differ by line.

## 4. Set up

After the yes.

- The wiki lines go in the user's own file (`local-file.md`, "Write").
- The personal wiki: `folders.md`, `tags.md`, `rules.md`.
- A new team wiki: the same three files, and the templates. An existing team wiki: nothing.
- No team wiki: the templates go in the personal wiki's `templates/`.
- No empty folders: a folder appears with its first page.
- What the user said about their data and metrics: `<personal wiki>/raw/<date>-set-up-notes.md` (`starter-files.md`, "Set-up notes"). No wiki page is written here; `brain-ingest` makes the pages.
- Existing pages: write the moves to a scratch file, then `python "<workspace root>/brain/scripts/wiki_move.py" "<wiki>" "<moves file>" --dry-run`. Clean: run it without `--dry-run`. A refusal: show it, fix the list with the user.
- Last, rebuild the index of the personal wiki, and of a team wiki made in this run, and pass on any `WARNING:` line.

## 5. Tell the user

- The inbox: drop any document in `<personal wiki>/raw/`, any note of your own in `<personal wiki>/raw/notes/`, and run `brain-ingest`. The set-up notes are waiting there now.
- To change the folders later: edit `folders.md`, or run this skill again. To add a kind of page: add a template.
- What moved, if anything.
