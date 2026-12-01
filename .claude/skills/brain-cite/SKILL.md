---
name: brain-cite
description: At the start of a project or a new request, find the wiki pages and sections worth reading for it and list them, each with a reason, in the project's braincite.md. Re-running adds new entries only.
---

# brain-cite

Lists, in the project's `braincite.md`, the wiki pages worth reading for the work. One sub-agent does all of it; you never open a wiki page or an index.

1. **Write the ask**: a few sentences on what the user is working on, what they want to find out, and the data, clients or methods involved. Cannot write it: ask the user. A run for one missing topic: the ask is that topic.
   - End it with `Metrics:` and every measure and method the work will use, by name. None known: leave the line out.
2. **Launch one `brain-context-analyst`** with: the ask, the workspace root (the folder holding `.claude`), and the project folder (or `none` when not in a project). Model: its own for a project's first run; `haiku` for a later run on one topic.
   - It builds the indexes, picks the entries, writes them into `braincite.md` and replies with the count, the "For the plan" lines and any `no page` lines.
3. **Use the reply**:
   - "For the plan" lines: what the plan or the interview must take from the wiki. Use them as given; each names its page.
   - `no page | <name>`: tell the user "The wiki has no page for <name>", and add a Gaps line to the session document.
   - Tell the user in one line how many entries were added. Nothing added: say so and suggest a fuller ask.

## braincite.md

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

- A side with no entries shows `None.`
- ` (flagged)`: someone said once the entry is not useful here. A second time, the main conversation moves the row to `## Dropped` (last in the file) with the reason. A dropped page is never listed again.
- Entries are never removed or reworded by this skill.
