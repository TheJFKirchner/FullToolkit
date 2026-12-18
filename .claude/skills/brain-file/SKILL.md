---
name: brain-file
description: File the session documents waiting in the personal wiki into personal wiki pages, update each project's page and mark the documents filed. Asks nothing until the end, then shows any addition the filer suggests. Run only when the user asks, or says yes to the offer to file at the end of a session.
---

# brain-file

Sessions write session documents as they go. This is the separate step that puts what they learned into the personal wiki. It runs start to finish without asking the user anything: three steps, then the report, which may end with suggested additions.

1. **Prepare.** Run `python "<workspace root>/brain/scripts/filing.py" prepare "<workspace root>"` (the workspace root is the folder holding `.claude`).
   - It finds the wikis (`CLAUDE.local.md`, else `CLAUDE.md`), builds both indexes, finds the session documents not yet filed and the lines left over from last time, lists the template names, and prints the filer's brief.
   - `Nothing to file.`: say so and stop. Only documents or notes are waiting: say they need `brain-ingest`, and stop.
   - Do not read the session documents or the indexes yourself.
2. **Hand the brief to one `brain-filer` sub-agent**: the printed block from `Personal wiki:` down to `Unfiled lines:`, as it is. The filer reads the documents by section, files the facts and corrections (never the Links or the Work entries, which stay in their session document), links the pages it touches and writes each project page, with one line per session under its Sessions heading.
   - The block says `SPLIT`: read the documents and group the lines by what they are about, judged from the lines alone. Never read an index or a page to do it.
     - A group is one subject: a table or feed, a metric, a client, a process, a kind of information. Lines noted for the same page are one subject.
     - Lines on the same subject go together whichever session they came from; a session's lines on one subject stay together.
     - About 10 to 30 lines a group. A few left over join the nearest group.
     - One filer per group, one after another, each given the block's first six lines, then its lines word for word under the document they came from, marked Facts or Corrections, with each document's braincite file. Before each filer after the first, rebuild the personal index (`python "<workspace root>/brain/scripts/wiki_index.py" "<personal wiki>"`), so it sees the pages the last one made.
     - Tell only the last filer to write the project pages, and give it the document paths for that.
3. **Finish.** Only once every filer has reported; if one did not finish, run nothing and tell the user. Run `python "<workspace root>/brain/scripts/filing.py" finish "<workspace root>"` with the filer's reply on standard input (several filers: their replies one after another).
   - It marks the documents filed, keeps each `not filed` line for next time, and adds `- Updates and documentation: [[<project>]] (personal wiki page)` to the `CLAUDE.md` of a project whose page is new.
   - Documents are not moved; `filed: true` is what marks them done.
4. **Tell the user** what happened, briefly, under the heading `🗂️ Facts filed`:
   - new pages created, then how many lines went onto which pages, then corrections made or recorded as conflicts;
   - each project page created or updated, or skipped and why;
   - each folder the filer created, with its line, and each `could move` line;
   - any `WARNING:` line the prepare step printed (a folder over its page limit, a name used twice), with a split or rename you would suggest. Move nothing unasked;
   - any line not filed and why; those are tried again next time;
   - under "Gaps", each gap line word for word. Gaps are not filed; they stay in their session document;
   - last, under "Suggested additions", the `suggested:` lines, numbered, five at most: the addition, its page and why. Say nobody stated these and they are not in the wiki, then ask which to add.
     - Yes to one: a Facts line in this session's document, as the user confirmed or reworded it. It goes in at the next filing.
     - No, or no answer: dropped.

Do not open or change wiki pages yourself; the filer does all of it.
