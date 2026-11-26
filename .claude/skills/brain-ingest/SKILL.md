---
name: brain-ingest
description: Pull the durable facts out of documents waiting in the personal wiki's raw folder and file them into personal wiki pages, with no questions asked. Run only when the user asks, after documents have been dropped in raw/.
---

# brain-ingest

Turns documents dropped in the personal wiki's `raw/` folder into facts and files them, the same way session documents are filed. It runs start to finish without asking the user anything.

1. **Find the two wikis.** In the workspace `CLAUDE.md` (beside `.claude`), under `## Wikis`, read the `Team wiki:` and `Personal wiki:` lines. A relative path is relative to the workspace root. Use them as two separate absolute paths; never assume one sits beside the other.
2. **Find the documents.** List the files directly in `<personal wiki>/raw/` (not its subfolders). None: say "No documents in raw/" and stop. Do not read them yourself.
3. **Hand them to one `brain-extractor` sub-agent.** Give it the document paths. It returns the durable facts, under the name of the document each came from. More than 5 documents: groups of 5, one extractor per group, all at once.
4. **Build both indexes.** Run `python "<workspace root>/brain/scripts/wiki_index.py" "<team wiki>"`, then the same for the personal wiki. Each writes `brain-work/index.md` in its wiki: every page with its description and section headings. Do not read the indexes yourself.
5. **Hand the facts to one `brain-filer` sub-agent.** Give it the facts as the extractor returned them, each under its document name, with the personal wiki and team wiki paths, both index paths, and the path of the project's `braincite.md` if there is one. It decides where each fact goes, creates a page when a topic has none, and works every fact in. No facts returned: skip to step 6.
6. **Tidy the raw folder.** Only once the filer has reported; if it did not finish, leave everything where it is and tell the user.
   - Move the documents to `<personal wiki>/raw/processed/` (`mkdir -p` the folder, then `mv`).
   - Add each line the filer reported as `not filed` to `<personal wiki>/raw/sessions/unfiled.md` (`mkdir -p` the folder first), one per line, as the filer gave it (each ends `(from: <document name>)`). The next brain-file tries them again.
7. **Tell the user** what happened, briefly: new pages created first, then how many facts went onto which pages, then any fact not filed and why.

Do not open or change wiki pages yourself; the filer does all of it.
