---
name: brain-ingest
description: Pull the durable facts out of documents waiting in the personal wiki's raw folder and file them into personal wiki pages, with no questions asked. Run only when the user asks, after documents have been dropped in raw/.
---

# brain-ingest

Turns documents dropped in the personal wiki's `raw/` folder into facts and files them, the same way session documents are filed. It runs start to finish without asking the user anything.

1. **Prepare.** Run `python "<workspace root>/brain/scripts/filing.py" prepare "<workspace root>"` (the workspace root is the folder holding `.claude`).
   - It finds the wikis (`CLAUDE.local.md`, else `CLAUDE.md`), builds both indexes, lists the template names and the documents directly in `raw/`.
   - "Documents waiting in raw/" shows `none`: say "No documents in raw/" and stop. Do not read the documents yourself.
2. **Hand the documents to one `brain-extractor` sub-agent.** Give it the document paths. It returns the durable facts, under the name of the document each came from. More than 5 documents: groups of 5, one extractor per group, all at once.
   - Show the user what came back before filing, under the heading `📥 Facts collected`: one bullet per fact, in plain words, under each document's name (more than 30 facts: under each subject group, below). Do not wait for an answer.
3. **Hand the facts to `brain-filer`.** Give it the printed block's first six lines (the wikis, the indexes, the templates folder and names), then the facts as the extractor returned them, each under its document name, and the path of the project's `braincite.md` if there is one. It decides where each fact goes, creates a page when a topic has none, and works every fact in. No facts returned: go to step 4 with an empty reply line `nothing to file`.
   - 30 facts or fewer: one filer.
   - More: group them by what they are about, judged from the facts alone. Never read an index or a page to do it.
     - A group is one subject: a table or feed, a metric, a client, a process, a kind of information (claims, eligibility, stop loss).
     - Facts on the same subject go together whichever document they came from; inside a group each fact stays under its document's name.
     - About 10 to 30 facts a group. A few left over join the nearest group.
   - One filer per group, one after another. Before each filer after the first, rebuild the personal index (`python "<workspace root>/brain/scripts/wiki_index.py" "<personal wiki>"`), so it sees the pages the last one made.
4. **Finish.** Only once every filer has reported; if one did not finish, run nothing and tell the user. Run `python "<workspace root>/brain/scripts/filing.py" finish "<workspace root>" --ingest` with the filer's reply on standard input (several filers: their replies one after another).
   - It moves the documents to `raw/processed/` and keeps each `not filed` line for the next `brain-file`.
5. **Tell the user** what happened, briefly, under the heading `🗂️ Facts filed`: new pages created first, then how many facts went onto which pages, then each folder the filer created and any `WARNING:` line the prepare step printed, then any fact not filed and why.

Do not open or change wiki pages yourself; the filer does all of it.
