# The brain (`brain.html`)

Title: **The brain**

Opening paragraph:

The brain is a folder of short notes that Cosmo reads before it starts work. I set it up because every new chat begins knowing nothing: not what a column means, not which table to trust, not what we decided last week. So you explain it again, and what one person works out stays in their head. The brain fixes both. It is plain text files, one page per topic, linked to each other (on disk it is a wiki folder), and it grows out of the work you were doing anyway.

## BrainCite: a project's reading list

It does not read the whole brain. The first time you start a project, Cosmo makes a reading list for it: a file called `braincite.md`, kept in the project folder. I call it the project's BrainCite. It is made once. Every later session on that project opens it and knows straight away which pages matter, without searching the brain again. Everything else stays closed, which keeps the main chat's desk clear.

Each entry names a page, the one section worth reading (or the whole page), and why: a reason tied to a step of the work, such as "Read before writing the cost per member calculation." Team pages and your own pages are listed separately.

The list also learns as the project goes on.

- A page that turns out not to help on this project is flagged.
- Flagged a second time, it moves to a Dropped list with the reason, and is never suggested for this project again.
- When the work turns to a topic the list does not cover, it is run again for that topic. New entries are added; nothing already there is removed or reworded.

SAMPLE (use this text exactly; this is the main example on the page, so make it large: the full width of the examples column, comfortable type, rendered as the markdown file `braincite.md` in a file frame, nothing trimmed). Beside or under it, five short numbered notes that point at the parts of the file (small numbered markers on the file, matched to the notes; plain, no decoration):
1. One list per project, made once and kept in the project folder.
2. The one section worth reading, or the whole page.
3. Why: always tied to a step of the work, never a summary of the page.
4. Flagged once: someone said this page did not help here.
5. Dropped: flagged twice, with the reason. Never suggested for this project again.
Caption: "A project's BrainCite, with everything such a file can hold. In the real format; made-up project."

```markdown
# BrainCite: Client D claims trend

## Team

| Page | Section | Why read it |
|---|---|---|
| [[trend-analysis]] | (whole page) | Read before planning; it sets the team's standard method for trend. |
| [[pmpm]] | Calculation | Read before writing the cost per member calculation. |
| [[member_months]] | Traps | Read before counting members; mid-month joiners are easy to count twice. |
| [[high-cost-claimants]] | What is known | Read when setting the threshold; it gives the team default and who may change it. |
| [[claims_header]] | Grain and keys | Read before loading claims; a claim repeats once per adjustment. |
| [[claims-hub]] | Which to use | Read before choosing a claims table; it says which source fits which need. |
| [[stop-loss]] | Overview | Read when explaining why Client D uses 150,000. (flagged) |

## Personal

| Page | Section | Why read it |
|---|---|---|
| [[client-number-sql-checks]] | (whole page) | Read before writing any query that feeds a client-facing number. |
| [[eligibility-file-layouts]] | What is known | Read before joining members to claims. |

## Dropped

| Page | Why dropped |
|---|---|
| [[risk-adjustment]] | Not used: this report has no risk-adjusted figures. |
| [[ibnr]] | Not used: months are by paid date, so nothing is incomplete. |
```

## How it grows

At the end of every session that did real work, the main chat leaves a short session file: what the session was for, what it found, and anything it learned that will still be true next time. Those last ones are facts. When you say "file it", the facts are lifted out and worked into the right pages, and linked to related pages. Nothing is filed without your say.

The findings stay behind on purpose. "A claim can appear twice in the feed" is knowledge, true next month for everyone. "May was high" is the answer to one question; it lives in the report that shows it, and the session file keeps a record of it in case you need to look back.

ANIMATION (keep the one from the first build, with Next step and Reset): a session file on the left and the brain graph on the right. The graph is pages (circles) in loose folder groups with links between them. The two fact lines lift out of the session file; one lands on an existing page, which is marked "updated"; the other becomes a new page in a folder group with a new link; the findings and summary are marked "stays here"; then a request runs and the new page lights up with the others it reads.
- Make the session file a REAL one in form: the actual sections and line format the toolkit writes (frontmatter, `# Session:`, `## Goal`, `## Facts`, `## Findings`, `## Summary`), as in the files under `test-wiki/personal/raw/sessions/` and the format in `.claude/output-styles/main-agent-instructions.md` ("Session document"). Shown as a file, not a designed card.
- Use real page names from the test wiki (`test-wiki/team/` and `test-wiki/personal/`) for the circles where they fit.
Caption: "What a session learned on Tuesday is read by whoever asks on Thursday."

## Folders, and yours versus the team's

You decide how it is organised, once. A setup skill asks what you do. Every brain starts with four folders: `data` (a folder per database, a page per table, and a hub page for each kind of information that says which table to use), `metrics`, `projects` and `concepts`. It proposes more to match your work. After that it looks after itself. A new page goes in the folder that fits, a new folder is made only when more pages like it are coming, and you get a nudge when one gets crowded. Folders keep the pages tidy; links are what connect them.

It works with a personal brain alone. A team brain is an optional second folder that every teammate's assistant reads. When a page of yours is ready, you ask to share it: the whole page moves across, after the assistant has read it and pointed out anything that might not belong in front of the team, such as a guess you never checked or anything personal. Links that pointed at your own pages are tidied to point at the team's.

When you learn something about a topic the team already has a page for, your own page of the same name holds only your additions. Its first line says so and links to the team page.

REAL: one actual brain page from the test wiki: `test-wiki/team/metrics/pmpm.md`, rendered as the markdown file it is in a file frame (trim to about 35 lines), so the reader sees what a page looks like: its sections, its sources, its tags, its links. Caption: "A real page. Sample data."

## What goes in, and what stays out

In: definitions and methods; how the data and systems behave, and the known traps; decisions and the reason for them.

Out: results, which stay in the report or deck that shows them; passwords, keys and other secrets; personal details about people.

The brain is only as good as what goes in. Keep each fact short, and say where it came from.

## Key files

| Skill | What it does | Worker it uses |
| --- | --- | --- |
| `cosmo-setup` | Sets you and your brain up by interview: who you are, where the brain lives, its folders and page layouts | none |
| `brain-cite` | Makes the reading list for a piece of work | `brain-context-analyst` |
| `brain-file` | Files a session's facts onto pages | `brain-filer` |
| `brain-ingest` | Pulls facts out of documents you drop in | `brain-extractor`, `brain-filer` |
| `brain-promote` | Moves a page to the team brain | `brain-promoter` |

Remove from the first build: the separate "run the request" graph section (the graph now lives only in the animation), the just-me / with-a-team switch, the five "what can I ask" lines, the two-column in/out visual (plain text now), the question headings.
