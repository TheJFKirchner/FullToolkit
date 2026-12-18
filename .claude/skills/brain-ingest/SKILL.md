---
name: brain-ingest
description: File the documents and hand-written notes waiting in the personal wiki's raw folder into personal wiki pages. Notes and all but very large documents are read whole; a very large document is cut to its facts first. Run only when the user asks, after files have been dropped in raw/ or raw/notes/.
---

# brain-ingest

Files what the user dropped in the personal wiki: documents in `raw/`, notes they wrote in `raw/notes/`. Filed the same way as session documents. Asks the user nothing until the end, except about a file that cannot be opened.

1. **Prepare.** Run `python "<workspace root>/brain/scripts/filing.py" prepare "<workspace root>"` (the workspace root is the folder holding `.claude`).
   - It finds the wikis (`CLAUDE.local.md`, else `CLAUDE.md`), builds both indexes, lists the template names, and lists each waiting document and note with its size and route.
   - Nothing waiting (`Nothing to file.`, or "Documents and notes waiting" shows `none`): say "No documents or notes waiting" and stop.
   - Never read a document or note yourself.

   | Route | Which files | Goes to |
   | --- | --- | --- |
   | `whole` | Every note. A document up to about 10,000 words or 20 PDF pages | Step 2 |
   | `extract` | A larger document | Step 3 |
   | `cannot open` | A type no sub-agent can read | Stays where it is. Run the rest, then agree a plan for it with the user |

2. **Whole files: `brain-filer`.** Give it the printed block's first six lines (the wikis, the indexes, the templates folder and names), one printed batch of paths, the "What to keep" lines, and the path of the project's `braincite.md` if there is one. It reads each file whole, files what is worth keeping, and creates a page when a topic has none.
   - One filer per printed batch, one after another.
   - Before every filer after the first, in this step and the next, rebuild the personal index (`python "<workspace root>/brain/scripts/wiki_index.py" "<personal wiki>"`), so it sees the pages the last one made.
3. **Large documents: `brain-extractor`, then `brain-filer`.** Launch the extractors together with step 2's first filer. Each gets document paths and the "What to keep" lines, and returns the durable facts under each document's name. More than 5 documents: groups of 5, one extractor per group.
   - Show the user what came back, under the heading `📥 Facts collected`: one bullet per fact, in plain words, under each document's name (more than 30 facts: under each subject group, below). Do not wait for an answer.
   - After step 2's last filer, hand the facts to `brain-filer`: the first six lines, the facts as returned, each under its document name, and the `braincite.md` path. No facts returned: no filer.
   - 30 facts or fewer: one filer.
   - More: group them by what they are about, judged from the facts alone. Never read an index or a page to do it.
     - A group is one subject: a table or feed, a metric, a client, a process, a kind of information (claims, eligibility, stop loss).
     - Facts on the same subject go together whichever document they came from; inside a group each fact stays under its document's name.
     - About 10 to 30 facts a group. A few left over join the nearest group.
   - One filer per group, one after another.
4. **Finish.** Only once every filer has reported; if one did not finish, run nothing and tell the user. Run `python "<workspace root>/brain/scripts/filing.py" finish "<workspace root>" --ingest` with the filer's reply on standard input (several filers: their replies one after another; no filer ran: the line `nothing to file`).
   - It moves what was filed to `raw/processed/` and keeps each `not filed` line for the next `brain-file`.
5. **Tell the user**, briefly, under the heading `🗂️ Facts filed`: new pages created first; then, for each document and note, what went onto which page, in plain words; then each folder the filer created and any `WARNING:` line the prepare step printed; then any fact not filed and why; then each file that could not be opened, to plan with the user.
   - Last, under "Suggested additions", the filers' `suggested:` lines, numbered, five at most: the addition, its page and why. Say the documents do not state these and they are not in the wiki, then ask which to add.
   - Yes to one: a Facts line in this session's document, as the user confirmed or reworded it. It goes in at the next `brain-file`. No, or no answer: dropped.

Do not open or change wiki pages yourself; the filer does all of it.

## What to keep

Given word for word to every extractor, and to every filer that reads whole files:

- Keep what is durable: still true and useful next month. How data, tables, systems, clients, contracts or methods behave; decisions and the reason for them; traps.
- Leave out public knowledge, to-dos, meeting logistics, scratch work and one-off numbers.
- Leave out anything about Claude Code, skills, sub-agents, prompts or the toolkit itself: the wiki is about the work.
