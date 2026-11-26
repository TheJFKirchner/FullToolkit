---
name: brain-file
description: File the session documents waiting in the personal wiki into personal wiki pages, update each project's page and mark the documents filed, with no questions asked. Run only when the user asks, usually at the end of a session or when documents have piled up.
---

# brain-file

Sessions write session documents as they go. This is the separate step that puts what they learned into the personal wiki. It runs start to finish without asking the user anything.

1. **Find the two wikis.** In the workspace `CLAUDE.md` (beside `.claude`), under `## Wikis`, read the `Team wiki:` and `Personal wiki:` lines. A relative path is relative to the workspace root. Use them as two separate absolute paths; never assume one sits beside the other. The scripts are in `brain/scripts/` at the workspace root.
2. **Find the documents.** Run `python "<workspace root>/brain/scripts/sessions.py" list "<personal wiki>"`. It prints every session document not yet filed. Check also for `<personal wiki>/raw/sessions/unfiled.md` (lines left over from last time). Neither: say "Nothing to file" and stop.
   - Read only each document's frontmatter (down to the second `---`) for its `project` and `folder`. Do not read the rest.
3. **Build both indexes.** Run `python "<workspace root>/brain/scripts/wiki_index.py" "<team wiki>"`, then the same for the personal wiki. Each writes `brain-work/index.md` in its wiki: every page with its description and section headings. Do not read the indexes yourself.
4. **Hand everything to one `brain-filer` sub-agent.** Give it the personal wiki and team wiki paths, both index paths, the path of each document with its project's braincite file (`<folder>/braincite.md` when that exists, else `none`), and the path of `unfiled.md` if there is one. It reads the documents by section, files the facts and corrections, links the pages it touches and writes each project page.
   - More than 30 lines to file (Facts and Corrections lines across the documents, plus the lines in `unfiled.md`): read the documents and split the lines into groups. Lines noted for the same page stay together; all lines with a topic or no hint go in one group. One filer per group, one after another, each given its lines word for word under the document they came from, marked Facts or Corrections, with each document's braincite file. Tell only the last filer to write the project pages, and give it the document paths for that.
5. **Mark the documents filed.** Only once every filer has reported; if one did not finish, change nothing below and tell the user.
   - Run `python "<workspace root>/brain/scripts/sessions.py" mark-filed` with the path of every document handed over, including any that held only a Goal.
   - Rewrite `<personal wiki>/raw/sessions/unfiled.md` to hold only the lines the filer reported as `not filed`, one per line, as the filer gave them (each ends `(from: <document name>)`). None: remove `unfiled.md`.
   - Documents are not moved; `filed: true` is what marks them done.
6. **Point the project at its page.** For each `project page: ... (new page)` line, open `CLAUDE.md` in that project's `folder`. Unless it already has it, add the line `- Project page: <project> (personal wiki)` on its own line just under the file's title. No `CLAUDE.md` there: create it holding only that line.
7. **Tell the user** what happened, briefly:
   - new pages created, then how many lines went onto which pages, then corrections made or recorded as conflicts;
   - each project page created or updated, or skipped and why (no `project` template in the team wiki);
   - any line not filed and why; those are tried again next time;
   - last, under "Gaps", each gap line word for word. Gaps are not filed; they stay in their session document.

Do not open or change wiki pages yourself; the filer does all of it.
