---
name: brain-promote
description: Move a personal wiki page to the team wiki - the whole page, into the team page of the same name or a new one in the folder that fits - after flagging anything that does not belong there. The only brain skill that changes team pages. Run only when the user asks.
---

# brain-promote

Moves a whole personal page to the team wiki. The user holds back lines; they do not pick them.

1. **Find the two wikis.** In `CLAUDE.local.md` (beside `.claude`), under `## Wikis`, read the `Team wiki:` and `Personal wiki:` lines. No such file, or no lines in it: the same heading in the workspace `CLAUDE.md`. A relative path is relative to the workspace root. Use them as two separate absolute paths; never assume one sits beside the other. No `Team wiki:` line: say there is no team wiki to promote to, and stop.
2. **Get the page.** The personal page the user named. None named: ask which. A page may sit in any folder: find it, and the team page of the same name, by file name (Glob `**/<name>.md`).
3. **Read the whole page, and flag.** Show only the lines that may not belong in a team wiki, numbered, each with why:
   - personal information: about a named person, or the user's own opinions, plans or to-dos;
   - written in the first person;
   - marked as a guess or unchecked (`#hunch`, `#verify`);
   - no source, where the team rules ask for one.
   - Nothing flagged: say so.
4. **Say where it goes.**
   - A team page of that name exists: "It joins the team page `<path>`."
   - None: "I would put it in `<folder>/`." Judge from the team wiki's `folders.md` and its index (`python "<workspace root>/brain/scripts/wiki_index.py" "<team wiki>"`, then read `brain-work/index.md`: which folder holds pages like it). No folder fits: say so and propose a new one with its line; it is made only on the user's yes.
5. **One question:** "Move the whole page? Tell me any flagged line to leave behind or reword." Wait for the answer. No: stop.
6. **Hand it to one `brain-promoter` sub-agent.** Give it the team wiki and personal wiki paths, the team index path, the personal page path, the lines to leave behind and any rewording word for word, and either the team page's path or the folder for a new one (with the folder's line, if the folder is new).
7. **The personal page afterwards.** The promoter reports it empty: delete the file and say so. Lines were left: it stays, holding only those.
8. **Tell the user** what moved: the promoter's lines as they are, `not moved` and `link removed` lines first.

Do not change either page yourself, beyond step 7.
