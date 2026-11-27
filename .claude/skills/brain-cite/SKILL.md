---
name: brain-cite
description: At the start of a project or a new request, find the wiki pages and sections worth reading for it and list them, each with a reason, in the project's braincite.md. Re-running adds new entries only.
---

# brain-cite

Lists, in the project's `braincite.md`, the wiki pages worth reading for what the user is working on.

The workspace root is the folder holding `.claude`. The two wikis are the `Team wiki:` and `Personal wiki:` lines in its `CLAUDE.md`; a relative path is from the workspace root. Use both as absolute paths below.

1. **Get the ask.** Write a few sentences: what the user is working on, what they are trying to do or find out, and the data, clients or methods involved. Take it from the conversation and the argument. If you cannot write it from those, ask the user. A title is not an ask. Run because context is missing for one topic: the ask is that topic, in the project's terms.
   - End the ask with `Metrics:` and every measure and method the work will use, by name (PMPM, member months, trend, high-cost claimants). None known yet: leave the line out.
2. **Build the two indexes.** Run `python "<workspace root>/brain/scripts/wiki_index.py" "<team wiki>"`, then the same with `"<personal wiki>"`. Each writes `<wiki>/brain-work/index.md`: every page of that wiki with its description and section headings. Do not read the indexes yourself.
3. **Hand them to one `brain-context-analyst` sub-agent.** Give it the ask in full, both wiki folders, both index paths, and the path of the project's `braincite.md` if there is one, so it skips what is already listed or dropped. It returns the entries to add, each with a why, and a `no page` line for each metric the wikis have no page for.
   - Model: the first run for a project uses the sub-agent's own model. A later run for one topic: launch it with model `haiku`.
4. **Add the entries to `braincite.md`** in the project folder (the folder this session is open in), under `## Team` or `## Personal`, as returned. No file yet: create it in the layout below. Not in a project folder: write no file; use the entries this session.
   - Never remove or reword an entry, and leave any ` (flagged)` mark as it is.
   - Never add a page listed under `## Dropped`.
   - Only the main conversation moves an entry to `## Dropped`, on page feedback; this skill never does.
5. **Tell the user** what was added, one line per entry. Nothing returned: say so and suggest a fuller ask.
   - A `no page` line: tell the user "The wiki has no page for <name>", and add a Gaps line to the session document.

Do not open wiki pages yourself; the sub-agent does the reading.

## Layout of braincite.md

```markdown
# BrainCite: <the project or ask, in a few words>

## Team

| Page | Section | Why read it |
|---|---|---|
| [[stop-loss]] | Traps | Read before writing the reimbursement calculation. |

## Personal

| Page | Section | Why read it |
|---|---|---|
| [[q4-renewal-analysis]] | (whole page) | Read before planning; it sets this pack's scope and deadline. (flagged) |

## Dropped

| Page | Why dropped |
|---|---|
| [[risk-adjustment]] | Not used: this pack has no risk-adjusted lines. |
```

- A side with no entries shows `None.` in place of its table.
- ` (flagged)` at the end of a "Why read it" cell: someone said once that the entry is not useful for this project. A second time, the row moves to `## Dropped` with the reason.
- `## Dropped` comes last and appears only once a row is dropped. A dropped page is never opened or listed again for this project.
