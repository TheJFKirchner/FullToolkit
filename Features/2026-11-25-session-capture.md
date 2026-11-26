# Session capture, the work skill and builders

Status: built
Date: 2026-11-25

The session facts file becomes a session document: one file per session holding the goal, facts, corrections to wiki pages, gaps in the wiki and a short outcome. The main conversation appends to it one line at a time and never edits a wiki page. A later, separate filing run works those lines into personal wiki pages, links the pages it touches, keeps one project page per project up to date and marks the document filed. The team wiki and the personal wiki become two independent folders. The source plan is `plans/session-capture-build-plan.md`; where this file and that plan differ, this file wins.

## Assumptions

1. Session documents go in `<personal wiki>/raw/sessions/<YYYY-MM-DD>-<short-name>.md`.
2. The workspace `CLAUDE.md` gets two lines, `Team wiki:` and `Personal wiki:`. The `brain/` folder is found beside `.claude`, with no line of its own.
3. Each wiki gets its own index at `<wiki>/brain-work/index.md`, git-ignored.
4. A twin page's top line becomes `Team page: [[name]]`; a relative path cannot work once the two wikis are in different places.
5. The old session facts format is dropped, not supported side by side. The one sample file in the test wiki is converted.
6. The `project` template is added to the test wiki's team templates. If a team wiki has no such template, the filer skips the project page and says so in its report.
7. The project page cites each session by the document's name as plain text, never a link.
8. `brain-promote` and `brain-promoter` change only to take the two paths.
9. The skills have no automated tests. The two scripts are checked by running them on the test wiki.

## Decisions from the interview

- **Replace, not layer.** The session document fully replaces the session facts file. Two capture formats would mean two filing paths.
- **The orchestrator is the main conversation.** The plan's "orchestrator" and the main agent are the same thing. "Toolkit work stays in this conversation" is kept; no sub-agents are added for the sake of capture. The sub-agent return format (result first, then facts with hints, missing context, page feedback) applies only when a skill actually uses a sub-agent.
- **Who starts the scout.** The main conversation runs `brain-cite` itself in two cases only: the project has no `braincite.md`, or context is missing for a topic. Filing and promoting still run only when the user asks.
- **When the document is created.** In a project folder, as soon as the high-level ask is clear, so a session that produces something but learns nothing still reaches the project page. Outside a project, at the first recorded line. A document that ends with only a Goal is marked filed and changes no page.
- **Sections.** Goal, Facts, Corrections, Gaps, Outcome. The plan's Notable section is dropped: anything worth keeping is a fact, and an "anything else" section invites activity logging.
- **Hints on every line.** `(page: name)` when it is a page worked from (in `braincite.md` or opened this session); `(topic: words)` otherwise. Never an invented page name.
- **Corrections.** A correction to a personal page is revised in place. A correction to a team page goes to the personal twin's `## Conflicts` section for the user to promote; `brain-promote` stays the only thing that changes team pages.
- **Gaps.** Listed in the filing report only and left in the session document. No gaps page. Rejected: a gaps page, as one more thing to maintain.
- **Filed flag.** `filed: true` in the document replaces moving files to `processed/`. Lines that could not be filed are still carried in `unfiled.md`.
- **Filing shape.** One filer, split only above 30 facts, as before. Rejected: the plan's one sub-agent per page, because each sub-agent has a fixed cost and one filer sees all the facts, so related facts land on the same new page. Grouping by hint in a script is therefore not needed.
- **Linking.** The filer had no linking instruction and personal pages were nearly unlinked. It now (1) links the first mention, in each section it edits, of any topic that has its own page; (2) fills a new page's connections section with links to related existing pages; (3) adds one link to each new page from the most related existing personal page. Only to pages that exist; never to session documents.
- **Same name on both sides.** A plain `[[name]]` always means the team page when both exist. Team pages never link to personal pages.
- **Dropped pages.** First complaint that a page is not useful for this project: `(flagged)` at the end of its "Why read it" cell. Second: the row moves to a `## Dropped` table with the reason. The scout skips dropped pages. `brain-cite`'s "never remove an entry" rule becomes "only the main conversation moves an entry to Dropped".
- **Project page.** A personal wiki page per project, written by the filer in the same run from Goal and Outcome, from a `project` template. Results stay in `findings.md`; Outcome is two or three sentences and points at findings instead of repeating them.
- **User.** The `user` field is the person's name from whichever loaded `CLAUDE.md` gives one, blank otherwise. Nothing is added to the shared workspace `CLAUDE.md` for it.
- **Two wikis.** Two independent paths that may be in different places; templates only in the team wiki; a separate index in each.
- **Scripts.** `brain/` stays and holds the shared scripts.
- **Not built.** The morning catch-up script. The finding/fact two-question test is unchanged.
- **Where.** Built in this repo only.

## Shared interface

Both builders build to this.

### Paths (workspace `CLAUDE.md`)

```
## Wikis
- Team wiki: `test-wiki/team`
- Personal wiki: `test-wiki/personal`
```

- A relative path is relative to the workspace root. Skills and the main conversation read these two lines; nothing else names a wiki location.
- Team wiki holds: pages, `templates/`, `rules.md`, `tags.md`.
- Personal wiki holds: pages, `rules.md`, `tags.md`, `raw/` (documents to ingest directly in it, `raw/sessions/`, `raw/processed/`).
- Scripts: `brain/scripts/` beside the `.claude` folder.

### Index script

- `python brain/scripts/wiki_index.py "<wiki folder>"` writes `<wiki folder>/brain-work/index.md` and prints how many pages it listed. Run once per wiki.
- Page paths inside an index are relative to that wiki folder.
- A skill that needs both runs it twice and passes both index paths on.

### Session document

`<personal wiki>/raw/sessions/<YYYY-MM-DD>-<short-name>.md`, short name = the project or topic.

```
---
date: 2026-11-18
user:
project: stop-loss-rebuild
folder: test-wiki/sample-project
filed: false
---

# Session: stop-loss-rebuild

## Goal
One or two lines.

## Facts
- 2026-11-18: One fact, one sentence. (page: stop-loss)
- 2026-11-18: Another fact. (topic: vision claims)

## Corrections
- 2026-11-18: The page says X; it is Y. (page: stop-loss)

## Gaps
- 2026-11-18: Needed X; not in the wiki. (topic: pharmacy rebates)

## Outcome
Two or three sentences at most, written once near the end.
```

- `project`: the project folder's name, or `none`. `folder`: the project folder's path, blank when `project` is `none`.
- Sections always in that order. Goal is always present; each other section appears only once it has a line.
- Facts, Corrections and Gaps lines all have the shape `- YYYY-MM-DD: one sentence. (page: <name>)` or `(topic: <words>)`. A Corrections line always uses `(page: ...)`.

### Sessions script

- `python brain/scripts/sessions.py list "<personal wiki>"` prints the path of every session document with `filed: false`, one per line (never `unfiled.md`).
- `python brain/scripts/sessions.py mark-filed "<path>" ["<path>" ...]` sets `filed: true` in each.

### Unfiled lines

`<personal wiki>/raw/sessions/unfiled.md`: one line each, ending `(from: <document name>)`. `brain-ingest` writes here too.

### braincite.md

- A first complaint adds ` (flagged)` at the end of the entry's "Why read it" cell.
- A second moves the row to:

```
## Dropped

| Page | Why dropped |
|---|---|
| [[risk-adjustment]] | Not used: this pack has no risk-adjusted lines. |
```

### Project page

- `<personal wiki>/<project>.md`, from `<team wiki>/templates/project.md`.
- Holds: what the project is (two or three lines), the work folder path, one status line (overwritten each time), recent sessions (one line each, outcome only, date in plain text, no link), about ten kept, older ones rolled into a short summary. A session with no Outcome adds no line.
- First time the page is created, `brain-file` adds to the project's `CLAUDE.md` (in `folder`): `- Project page: <project> (personal wiki)`.

## Tasks

### 1. Capture side

- **Goal:** the main conversation writes the session document, uses the two wiki paths, starts the scout itself in the two agreed cases, passes the sub-agent return format on, and handles flagged and dropped pages.
- **Builder:** factory-builder, Opus (agent design).
- **Owns:** `.claude/output-styles/main-agent-instructions.md`, `CLAUDE.md`, `.claude/skills/brain-cite/`, `.claude/agents/brain-context-analyst.md`, `brain/scripts/wiki_index.py`.
- **Done when:** the output style describes the document, its sections, the line shape, the hints and when it is created, and no longer mentions session facts files or a single wiki root; `CLAUDE.md` has the two wiki lines; the index script writes one index per wiki and was run on both test wikis; `brain-cite` and the analyst take two wikis and two indexes; the flagged mark and the Dropped table are handled, and the scout skips dropped pages.
- **Runs with:** task 2, in parallel.

### 2. Filing side

- **Goal:** filing reads session documents, links pages, handles corrections, writes the project page and marks documents filed.
- **Builder:** factory-builder, Opus (agent design).
- **Owns:** `brain/scripts/sessions.py` (new), `.claude/skills/brain-file/`, `.claude/skills/brain-ingest/`, `.claude/skills/brain-promote/`, `.claude/agents/brain-filer.md`, `.claude/agents/brain-promoter.md`, `.claude/agents/brain-extractor.md`, `test-wiki/`, `README.md`, `.gitignore`.
- **Done when:** `sessions.py` lists unfiled documents and marks them filed, checked on the test wiki; the filer follows the three linking rules, the corrections rule and the same-name rule; the filer writes the project page from the new template and reports when the template is missing; `brain-file` adds the pointer line and reports gaps; the sample session document, the twin pages and `personal/rules.md` in the test wiki are in the new form; the README describes the new setup.
- **Runs with:** task 1, in parallel.

### 3. Live check

- Done by the main conversation after both builders report: one real `brain-file` run against the test wiki with the converted sample document, checking links, the project page, no appending at the bottom of pages, team pages untouched and the filed flag. The test wiki is then restored.

## What was built

Built as planned, with these points settled during the build:

- **New twin pages get a `## Conflicts` section** after the team page's headings. Team pages have none, so without it a correction against a team page could never be recorded. `personal/rules.md` in the test wiki says so.
- **Project page trigger.** The page is created or updated only when a session document has an Outcome.
- **Pointer line with no `CLAUDE.md`.** If the project folder has no `CLAUDE.md`, `brain-file` creates one holding only the pointer line.
- **Gaps line.** The main conversation records a gap only when re-running the scout finds nothing for the missing topic.
- **No project folder.** `brain-cite` writes no `braincite.md`; the entries are used for that session only.
- **Script paths.** Skills call the scripts as `<workspace root>/brain/scripts/...`, since a session may be open in a project folder.
- **Sub-agent reply lines.** `fact: ... (page|topic: ...)`, `missing: ...`, `page <name>: not useful for this`, `page <name>: wrong about <what>`.
- **Fix round.** The first live filing run left mentioned topics unlinked and wrote connection lines carrying details copied from team pages, cited to the session. The filer now checks each line it writes against both indexes, and a connection line says only how two pages relate (a plain `See [[name]].` when the filed lines give no relation). A second live run confirmed both.

Checked by two live filing runs of the sample session document against the test wiki, which was restored afterwards. In both the team wiki was untouched, contradictions went to the twin's Conflicts section, the project page was written, nothing was appended at the bottom of a page and the document was marked filed.

Left open:

- A `## Dropped` entry names a page with a plain `[[name]]`; whether that covers a personal twin of the same name is not defined.
- When `brain-promote` creates a new team page, the personal page should become a twin, but the promoter never changes headings.
- A project folder that gets a `CLAUDE.md` holding only the pointer line may look to the `toolbox` skill like a project that already has a map.
- Pointer lines carry no source, while `personal/rules.md` asks every statement to end with one.
- The capture side (the output style) is not yet tried in a real session.

## Later in the same conversation: the work skill, builders and findings

Decided and built directly, without builders, as skill work.

- **One `work` skill replaces `toolbox`.** It is the way into any work request: an overview with two tables, and three pages read only when reached (`grill`, `set-up`, `build`). Rejected: three separate skills, which would each have to hand off to the next by name; and putting the interview into the main agent instructions, which load in every session.
- **The gate.** The main agent instructions say only that a work request starts with `work` and nothing is built until the user confirms. A quick question of the data, or a small change to an existing report, dashboard or deck, skips it.
- **Grilling.** The method is the user's own grilling skill, copied into `work/references/grill.md` so the repo does not depend on a personal setup: a design tree worked in rounds, every open question asked at once with a recommended answer.
- **Two tables in the skill.** Interview templates (kind of work, what to steer toward, settled when) and output templates (output, what it is, what makes it). Both are first drafts for the user to edit.
- **Work no skill covers.** A script, a data pull or a general analysis is built by the `build` page's rules: the project layout, the Scripts rule, a header comment on every script, a map row with its refresh step.
- **Scripts rule** (workspace `CLAUDE.md`, so builders read it): one script per purpose, such as the monthly analytics or the weekly analytics; a script may write several outputs; never one script per calculation.
- **Agents.** `builder-sonnet` (several steps, needs judgement) and `builder-haiku` (mechanical, known answer) return the files they changed, then facts, findings, missing context and page feedback; each carries a short definition of a fact and a finding, and the main conversation decides what is recorded. `reader` (haiku, read-only) answers one question about scripts or project files in bullets with file and line. `brain-context-analyst` gains an answer job: one question, answered from the wiki in bullets naming page and section. No other haiku readers.
- **Fact definition.** Stays in full in the main agent instructions. Rejected: moving it to the workspace `CLAUDE.md`, once the builders carried their own short version.
- **Findings.** The `findings` skill is removed; its rules are in the main agent instructions in shorter form, since recording happens all session.
- **Toolkit work.** Work on skills, sub-agents or settings records no findings, no facts and no session document.

Not tried in a real session: the `work` skill, the two builders, the reader and the analyst's answer job.

## Later again: orchestration, reports, and what the interview produces

Decided and built directly. Where this section and the one above differ, this one wins.

- **The flow is interview -> plan -> build -> done.** The plan is what the interview produces; build is when the thing is made. The flow is one line in the main agent instructions; the stages are the `work` skill.
- **The main conversation orchestrates.** It plans in the larger model and assigns every build item to a sub-agent by complexity, so the cheaper models do the building. It does not open scripts or data and does not write code, not even a one-line fix: a "one-line fix" has a habit of becoming fifteen calls in a conversation already full of the interview. It reads the map, the plan, `braincite.md`, the wiki sections it names and sub-agents' replies; it writes the plan or brief, the map, `findings.md` and the session document. This reverses the older lines "toolkit work stays in this conversation" and "never split a small edit across subagents".
- **Start-up cost, measured.** A scoped `reader` starts at about 10,500 tokens and `builder-haiku` at about 16,700; a general-purpose agent with every tool starts at about 56,700. The old "about 60K each" line was true only of unscoped agents and is removed. Agents list only the tools they need; the builders have Read, Edit, Write, Glob, Grep and Bash.
- **Output templates are what the interview produces,** not what is being made. Two to start: a project plan (`plan.md` and the map, for a new project or a rescope) and a brief (one request; shown in the conversation and not saved). The brief's core is a table: item, builder, writes in, done when. Each row becomes one sub-agent's instructions.
- **Interview templates are a table of links to markdown files,** one per kind of interview. It starts empty; the user adds to it.
- **`analysis` is renamed `reports`** and holds only report-making. Its "explore a question" page is removed: answering a question of the data is ordinary work, and rules such as checking each date basis belong to the wiki page for the metric or method in use.
- **General analytics is the default build page.** `work/references/analytics.md` is written for builders: a quick look runs inline and saves nothing; anything kept is a script, one per purpose; definitions and methods come from the wiki pages the brief points to; every figure comes from running the script.
- **Design library.** Its `from: analysis` label on items is left as it is; it records where an item came from.

