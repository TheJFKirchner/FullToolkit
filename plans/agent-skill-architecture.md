# Plan: where skills live, who reads them, and how work is handed to sub-agents

Written 2026-12-12 from a chat conversation with James (phone, no repo open at the time), then checked against this repo the same day. Not started. Nothing under `.claude/` was changed by this file.

For a Claude Code session to read before changing how skills, agents and interview pages are arranged. It is long on purpose: the reasoning is kept so a later session does not re-argue it.

## 0. How to use this file

- Read sections 1 to 4 for the design and why.
- Section 5 is the audit: what this repo already does, and the gaps.
- Section 6 is the proposals. Each stands alone: what changes, which files, how to test, what could go wrong.
- Section 7 is James's decisions. Nothing in section 6 is built until he has answered the ones it depends on.
- Section 10 is the suggested first prompt.
- Working rules for whoever builds this:
  - Plan first. Show James the plan. Build on a branch.
  - A change to a deliverable skill: review its interview page in the same change (each skill's main page already says so).
  - When a proposal is built: one new file in `Features/`, one new row in `Features/README.md`. Never edit an older `Features/` file: they are history, and they name old paths on purpose.
  - Do not run `plans/orchestration-test.md` or the export tests unless James asks. They take long and cost real money.

## 1. The question this answers

James's words, shortened:

1. "Do I give subagents the same skill access, or do I have the main conversation read skills and assign out accordingly?"
2. "Where do I store the skills themselves, if I do not want the main agent reading, or more so discovering, them except in rare circumstances?"
3. "Sometimes by necessity interviewing and orchestrating needs to read some files or have some fundamental understanding. Contemplating an interview guide skill that is the bare information the main agent would need."
4. "Why would I have dashboard-specific builders if most of the dashboard information is located outside of the subagents? Would it not make more sense to have general builder subagents?"
5. "Would it make more sense to restructure the reference doc to handle actions like add section, modify section? How would subagents know what to read?"

Short answers, each expanded below:

1. Neither. Each side gets only what it acts on.
2. Knowledge a sub-agent reads by path does not need to be discoverable by the main conversation at all.
3. Yes. One page per kind of deliverable holding only what the main conversation needs to ask and to hand over. This repo already has them: the interview pages.
4. Yes. Agents are split by role; knowledge is split by domain. This repo already does this: `builder-sonnet`, `builder-haiku`, `reader`.
5. Keep the knowledge organised by topic. Add a small job-to-page table at the entry point. This repo already does this: the "Your page" table on each deliverable skill's main page.

## 2. Principles

### 2.1 Split agents by role, split knowledge by domain

- Role: what kind of work an agent does (plan, build, read, review, advise). Few, stable, reused across every domain.
- Domain: what the work is about (dashboard, report, deck, Excel, analysis). Grows over time.
- A new domain should add knowledge files, not agents.
- An agent per domain is a thin wrapper once the knowledge lives in files: it only says "read these".

### 2.2 Each side reads only what it acts on

| Reader | Needs to know | Never needs |
| --- | --- | --- |
| Main conversation | What can be asked for, what to ask the user, what to hand over, who to hand it to | How anything is built |
| Builder | The rules of building, which page covers its job, what done means | What to ask the user |
| Reader | One question and where to look | Everything else |

- Two failure modes this avoids:
  - Main reads the building rules and relays them: main's context fills with text it never acts on, and the relay loses detail.
  - Every agent can reach every skill: the wrong one gets picked, and two agents both think a job is theirs.

### 2.3 Two entry points per domain, joined only by words

- Main's entry point: the interview page. Questions, defaults, what the brief must say.
- Builder's entry point: the domain's map. Rules that always hold, one job-to-page table, what done means.
- They share vocabulary and nothing else: the names of jobs, pieces, controls, skills. If the interview page offers something, the builder's pages must have a section for it under the same name.
- Drift between the two is the main risk of this design. Section 6, proposal P3 is the guard.

### 2.4 The handoff is the contract

- Main fills in a fixed set of fields. The builder reads them. Neither needs the other's knowledge.
- The handoff names the domain and where to start reading. It says what is wanted and where. Never how.
- Paths, not contents.

### 2.5 Knowledge is organised by topic, routed by job

- Topics are stable (structure, filters, data, the look). Jobs multiply (add, change, move, remove, restyle, refresh) and overlap: "add a section" and "change a section" lean on the same rules.
- Organising the files by job duplicates rules. Organising by topic and adding a table "job -> pages" does not.
- A job gets its own page only when it has real ordered steps that are easy to get wrong.

### 2.6 When main needs more than its page

- It asks; it does not read. One `reader` with one question and the place to look. Main gets the fact without the file.
- If main keeps needing the same fact, that fact belongs on the interview page.

### 2.7 When a domain-specific agent is still worth having

Only when something other than knowledge differs:

- Tools or permissions (an agent that may deploy when builders may not).
- Model (cheap for mechanical work, stronger for judgement). This repo already splits builders this way.
- Rules that keep getting skipped: a dedicated agent with the rules built in guarantees they are in context from its first turn.
- Routing: main keeps sending the work to the wrong place, and a named agent with a sharp description fixes it.

Start general. Promote a domain to its own agent only when one of these shows up in practice. `design-advisor` (opus, read-only, index only) and `design-librarian` are examples that pass this test.

## 3. How Claude Code treats skills and sub-agents

Read from the Claude Code docs on 2026-12-12. Check them again before relying on any line: these behaviours change.

- Sub-agents: https://code.claude.com/docs/en/sub-agents
- Skills: https://code.claude.com/docs/en/skills

What the docs said that day:

- A sub-agent starts with a fresh context. It does not carry over skills the main conversation already loaded.
- A sub-agent's `skills:` frontmatter field preloads the named skills: their whole text is put in its context at start.
- That field controls preloading only. A sub-agent that has the `Skill` tool can still find and call project, user and plugin skills by itself.
- A sub-agent with no `Skill` tool (left out of `tools`, or listed in `disallowedTools`) cannot call skills at all.
- `disable-model-invocation: true` on a skill:
  - Claude does not call it by itself. A person still can, with `/name`.
  - Its description is not loaded into context.
  - It cannot be preloaded into a sub-agent with `skills:`.
- `user-invocable: false` is the opposite: hidden from the `/` menu, still callable by Claude, description still in context.
- Permission rules can deny a skill by name: `Skill(name)` exact, `Skill(name *)` prefix.
- A `skillOverrides` setting can turn a skill off without editing its file.

Not stated on the pages read, so test before relying on it:

- Whether a deny rule for a skill also removes its description from context.
- Whether a deny rule in project settings applies to sub-agents.
- Whether `user-invocable: false` blocks preloading.

What this means here:

- This repo's builders have `tools: Read, Edit, Write, Glob, Grep, Bash`. No `Skill` tool. They reach a skill's pages by file path only.
- So for a builder, a "skill" is already just a folder of markdown. Whether the main conversation can discover that folder is a separate switch, and flipping it costs the builder nothing.
- The preloading limit of `disable-model-invocation` does not matter in this repo: nothing preloads.

## 4. The generic pattern

For any toolkit, before mapping it to this repo. Names here are neutral on purpose.

### 4.1 Layout

```
.claude/
  agents/
    builder.md          general; reads the handoff, then the domain's index
    reviewer.md         general; fresh eyes, read-only
    reader.md           general; one question, one place
  skills/
    interview/          the one skill main sees for planning work
      SKILL.md          the interview process, same for every domain
      briefs/
        <domain>.md     main's page for that domain
  refs/                 not skills: nothing here is listed to main
    <domain>/
      index.md          builder's entry point
      <topic>.md        one per topic
    shared/
      <standard>.md     used by more than one domain
```

### 4.2 Main's page for a domain (a "brief" page)

```markdown
# Dashboard brief

## Can build
- layouts: single-page | tabbed | drill-down
- charts: line, bar, stacked bar, heatmap, table, KPI tile
- themes: light | dark
- output: live app | static HTML export

## Cannot build
- a live database connection in the HTML export
- more than about 8 charts on a page

## Ask
- audience?
- the one question the dashboard answers?
- metrics and grain?
- filters?
- output type?

## Defaults if the user does not care
- single page, light theme, KPI tiles on top, trend below

## Handoff (every field required)
- domain: dashboard
- job: <a name from the index's job table>
- read first: refs/dashboard/index.md
- goal: <one sentence>
- data: <table or file path, grain>
- choices: <layout, theme, output>
- pieces: <list: type, metric, split>
- done when: <something that can be run or checked>
```

### 4.3 The builder's entry point for a domain (an "index")

```markdown
# Dashboard index

## Always
- one chart, one component file
- figures worked out in the data layer, never in chart code
- colours from theme tokens only
- every chart: title, unit, source line

## Never
- inline styles
- a new chart library
- data fetched inside a component

## By job
- add a section     -> structure.md, design.md
- change a section  -> structure.md (design.md if the look changes)
- restyle or theme  -> themes.md, design.md
- export            -> export.md
- new dashboard     -> structure.md first, then the rest

## Done means
- it builds with no errors
- both themes draw
- every handoff field shows up in what was built
```

### 4.4 How they differ

| | Main's page | Builder's index |
| --- | --- | --- |
| Reader | Main conversation | Builder, reviewer |
| Answers | What should we make? | How must it be made? |
| Holds | Choices, questions, defaults, handoff form | Rules, job table, what done means |
| Produces | A filled-in handoff | Working files |
| Changes when | An option is added or removed | A convention changes |
| Shares with the other | Names only | Names only |

### 4.5 How a builder knows what to read

Not from its `description`: that line is for main, to pick the agent. Three layers:

1. The agent's own body, written once, generic: "The handoff names a domain and a job. Read that domain's index first. Follow its job table. Read nothing else unless blocked."
2. The handoff, per task, from main: the domain, the job, the read-first path.
3. The index, per domain: job -> pages.

## 5. Audit: this repo against the pattern

Read for this audit: `CLAUDE.md`, `README.md`, `.claude/output-styles/main-agent-instructions.md`, the `work-grill` and `work-build` main pages, `work-grill/references/interviews/dashboard.md`, the `dashboard`, `reports` and `design-plus` main pages (design-plus: top only), `builder-sonnet`, `builder-haiku` (by diff against sonnet), `reader`, `design-advisor`, the frontmatter of every agent and skill, `Features/README.md`, the top of `plans/orchestration-test.md` and `plans/export-tests/README.md`.

Not read: the reference pages inside `dashboard`, `presentation`, `excel-work`, `commentary`; the brain skills and agents; the other interview pages; any script. Anything below about those is from file names and cross-references only. Check before acting.

### 5.1 Names: pattern -> this repo

| Pattern | This repo |
| --- | --- |
| Interview skill | `work-grill` |
| Main's page per domain | `.claude/skills/work-grill/references/interviews/<kind>.md` (`dashboard.md`, `report.md`, `deck.md`, `excel.md`, `deliverable.md`) |
| The handoff | A row of the brief in `work-build`, plus "Each builder is told" |
| Builder's entry point | The deliverable skill's main page (`.claude/skills/dashboard/SKILL.md`, and the same for `reports`, `presentation`) |
| Job table | "Your page" on that main page |
| Topic pages | `.claude/skills/<skill>/references/*.md` |
| General builder | `builder-sonnet`, `builder-haiku` (split by model, not by domain) |
| Ask, do not read | `reader` |
| Main's own rules | `.claude/output-styles/main-agent-instructions.md` |
| Shared standards | `CLAUDE.md` (layout, scripts, refresh steps, terms) |

### 5.2 Already in place

- Agents by role. No dashboard builder, no report builder.
- Main is told never to open a skill's reference page, and that the deliverable skills' main pages are maps for the builder.
- One interview page per kind of deliverable, each saying what to read first and what to ask. The interview page says the deliverable skill is not needed for the interview.
- The brief says what and where, never how; it names the skill; the builder reads the reference pages itself.
- Each deliverable skill's main page is short (69 to 79 lines) and ends in a job-to-page table. "One page for your job. Never more, unless that page sends you on."
- Knowledge is reused across domains by pointing, not copying: the `reports` main page sends its jobs to the `dashboard` skill's reference pages.
- Each deliverable skill names its interview page and says to review it in the same change. The pairing exists; nothing checks it.
- Builders cannot call skills (no `Skill` tool). They read by path.
- Model tiering, a read-only `reader`, a fixed reply format.

So most of what the chat conversation arrived at is how this repo already works. The gaps are narrower.

### 5.3 Gaps

| # | Gap | Why it matters |
| --- | --- | --- |
| G1 | `dashboard`, `reports`, `presentation` and `design-plus` are ordinary skills. Their descriptions are listed to the main conversation every session, and main can call them by itself. Only an instruction in the output style stops it | This is the "discovering them" problem. A written rule is weaker than the skill not being on the list |
| G2 | The builder works out which deliverable page to open from a table in its own file. Both builder files carry the same table of skill paths | A new kind of deliverable means editing both builder files. A path that moves breaks two files nothing checks |
| G3 | The handoff has no job field. The builder reads the map and picks the page | Probably fine: the maps are short. Unmeasured. If builders open more pages than their job needs, this is why |
| G4 | Nothing checks that the names and paths the pages use to point at each other still exist | Section 2.3: drift is the main risk. Today it is caught by a builder reporting `missing:` mid-build, or not at all |
| G5 | Interview pages say what to ask. They say little about what cannot be built | Main can sign off something the builder then reports as `not done:`. One round trip lost per case. Unknown how often this happens |
| G6 | No general reviewer. Checks are each tool's `check.py`, plus `commentary-auditor` for commentary | May be the right answer: the checks are mechanical and cheap. Listed as an open question, not a fault |

Sizes, for scale (frontmatter `description` only, characters):

- `dashboard` 231, `reports` 484, `presentation` 478, `design-plus` 425. Together 1,618.
- All 17 skills together: 6,137. Two already carry `disable-model-invocation: true` (`ask-cosmo`, `cosmo-setup`), so their descriptions should already be out of context.
- So G1 is worth a few hundred tokens a session. The token saving is small. The point of fixing G1 is behaviour: main cannot wander into builder knowledge if it is not offered.

## 6. Proposals

In suggested order. Each is independent unless it says otherwise.

### P1. Take the builder-only skills off main's list (G1)

Two ways. Pick one (decision D1).

#### Option A: a flag. Recommended first step

- Add `disable-model-invocation: true` to the frontmatter of `dashboard`, `reports`, `presentation`.
- Nothing moves. No path changes anywhere. Builders are untouched: they read by path.
- A person can still type `/dashboard` to load the map into the main conversation on purpose. That is the "rare circumstances" door.
- The repo already does this for two skills.

`design-plus` is a separate call (decision D2):

- Its main page says the main conversation needs it "only to save a visual or change the library itself".
- The output style routes "save that" to `design-librarian` with no skill loaded.
- So the remaining main use is changing the library itself (add, change, rename, retire an item).
- Flag it and that job needs either `/design-plus` typed by James, or a route to `design-librarian` written into the output style.
- Default if James does not say: leave `design-plus` as it is in this step.

Files:

- `.claude/skills/dashboard/SKILL.md`, `.claude/skills/reports/SKILL.md`, `.claude/skills/presentation/SKILL.md`: one frontmatter line each.
- `.claude/output-styles/main-agent-instructions.md`: the line "The main pages of the `reports`, `presentation` and `dashboard` skills are maps ... open one only when you need that map". After the flag, main cannot open one through the `Skill` tool. Reword to say how it does when it truly needs to: read the file by path (the output style lists what main may read: decide whether a skill's main page joins that list), or send a `reader`. Recommended: a `reader`, to match section 2.6.
- `README.md`: the Skills section's opening lines, to say these three are not offered to the main conversation.

Check first, because the docs do not settle it:

- The brief names the skill by name (`dashboard`). That is a label the builder maps to a path in its own table. Confirm nothing in `work-build` or the output style calls the `Skill` tool on these three.
- Search every page for a line that has the main conversation load `reports`, `presentation` or `dashboard`. `excel-work`'s main page says "this skill is not loaded" for one path, which suggests the wording is already careful. Confirm for the other three.

Test:

- New session in the repo root. Ask "what skills do you have?" or check the skill list: the three should be absent.
- "Make a dashboard on the sample data" should go to `work-grill` and its interview page, as today.
- A small change to an existing dashboard should still brief a builder naming `dashboard`, and the builder should still open the map.
- `/dashboard` typed by hand should still load the page.
- Then one export test that builds a deliverable (`run-1-analysis-report`), only if James asks for it.

Risks:

- Main loses three descriptions it may have been using as routing hints ("something a reader filters is a dashboard"; "not .pptx"). Those distinctions should be on the interview pages or in `work-grill`'s description. Check that each "Not for ..." clause in the three descriptions is said somewhere main still reads. If not, move it there in the same change.
- Behaviour described in section 3 may have changed. Re-read the docs.

#### Option B: move them out of `skills/`

- Move the knowledge to a folder that is not a skills folder, for example `.claude/refs/dashboard/`, and rename each `SKILL.md` to `index.md`.
- Cleaner in principle: the folder name says what the files are, and no flag has to be remembered on the next deliverable skill.
- Costs, from a search of this repo on 2026-12-12 for `.claude/skills/<dashboard|reports|presentation|design-plus>`:
  - `.claude/skills/design-plus/scripts/build-index.js`: 8 places. It writes refreshed starter files into the three skills' `starter/` folders. The dashboard starter is the master copy for the other two.
  - `.claude/agents/builder-sonnet.md`, `.claude/agents/builder-haiku.md`: 4 each.
  - `README.md`: 5.
  - `.claude/skills/reports/SKILL.md`: 2. `.claude/agents/design-librarian.md`: 2.
  - One each: `dashboard/SKILL.md`, `dashboard/references/add-a-section.md`, `dashboard/references/change-the-look.md`, `presentation/references/add-a-slide.md`, `design-plus/SKILL.md`, `design-library/support/index.md`, `design-library/support/pieces.js`, `design-library/support/react-draw.js`, `cosmo-overview/storyline/04-deliverables.md`, `plans/feedback-and-tests.md`.
  - `Features/*.md` also name the old paths. Leave them: history.
  - The three folders hold 64, 59 and 56 files, most of them the `starter/` copied into every new output.
  - Every page that says "the `dashboard` skill" in words would need a decision: still call it a skill, or not.
- `/dashboard` stops working. The rare-case door becomes "read the index by path" or a `reader`.
- Recommended only if James wants the folder layout itself to carry the rule. Do Option A first either way: it is one line each and proves whether anything depended on main seeing these skills.

### P2. One place that maps a kind of deliverable to its builder page (G2)

Today: the brief names a skill; each builder file holds a table from skill name to path.

Change:

- The interview page's "The brief" section gives the read-first path, and the brief row carries it: `Read first: .claude/skills/dashboard/SKILL.md`.
- The builder files lose their per-deliverable rows. What stays is the generic rule from section 4.5: read the page the brief names first; it is a map; open the one page it gives for your job.
- Rows with no interview page stay in the builder files or get a home: "Analysis, a script, a data pull, a data asset" -> `work-build/references/builder-analysis.md`; the two `excel-work` reference pages.
- The fallback "It names no skill: pick from this table" becomes: no page named and the item is analysis -> the analysis page; anything else -> `not done:`.

Result: a new kind of deliverable touches its own skill folder, one interview page, and the lists in section 8. No agent file.

Files:

- `.claude/agents/builder-sonnet.md`, `.claude/agents/builder-haiku.md`: "Your page".
- `.claude/skills/work-grill/references/interviews/*.md`: "The brief" section of each.
- `.claude/skills/work-build/SKILL.md`: "Each builder is told" (it says "The skill it uses, by name").
- `.claude/output-styles/main-agent-instructions.md`: the line "A brief for a report, deck or dashboard says what is wanted and where, and names the skill the builder uses".

Trade-off:

- Main now carries a path, where before it carried a name. This fits "paths, not contents", and the path comes from a page main already reads.
- A small change that skips the interview page still needs the path. Main reads the output's map for a small change, not the interview page. Either the output style keeps a three-line table (kind -> page), or the builder keeps a fallback table. If the fallback table stays, P2 saves little. Decide this before building (decision D3).

Worth doing if more kinds of deliverable are coming. Skip if the set (report, deck, dashboard, Excel, analysis) is stable: two tables of seven rows is not a real burden.

### P3. A check that the pages still point at things that exist (G4)

One script, read-only, run by hand after any change under `.claude/`.

It reports, one line each with file and line:

- A path in backticks under `.claude/`, `design-library/` or `brain/` that does not exist. Read from: every agent file, every skill page and reference page, the output style, `CLAUDE.md`, `README.md`.
- A skill name used in the output style's tables, in `work-build`'s "Each builder is told" list, or in an agent's "Your page" table, with no folder in `.claude/skills/`.
- An agent name used in the output style or a skill page with no file in `.claude/agents/`.
- A deliverable skill that names an interview page that does not exist, and an interview page that names a skill that does not exist. Both directions.
- A reference page named in a "Your page" or "Your pages" table that does not exist in the folder the table says.
- A reference page in a skill's `references/` that no table or page points to (a warning, not a fault: it may be reached from another reference page).
- If P4 is built: a job name on an interview page with no row in that skill's job table.
- If P5 is built: an item under "Cannot build" whose named piece has since appeared in a reference page (a warning: the limit may be out of date).

Rules for the script, to match how the repo's other scripts are written:

- Line 1: a comment saying what it is for, 15 words at most.
- Prints problems as text. Exit code 0 when clean.
- Skips `Features/` (history) and `plans/` (plans name things that do not exist yet).
- Skips paths with `<...>` placeholders and paths inside a project (`reports/<name>/...`).
- No fixes. It reports; a person or a builder fixes.

Where it lives: decision D4. Default: `.claude/skills/work-build/scripts/toolkit_check.py`, beside `project_index.py`. It is a toolkit tool, not a project tool, so James may want it elsewhere.

Where it is mentioned: one line in `README.md`. Not in `CLAUDE.md` (every sub-agent reads that) and not in the output style (work on skills records nothing and should cost main nothing).

Test: run it on the repo as it stands. Every line it prints is either a real broken pointer (fix it, or list it for James) or a false alarm (tighten the script). Then break one path on purpose and confirm it is reported.

This is the cheapest proposal and it stands alone. It is useful even if nothing else here is built.

### P4. A job field in the handoff (G3). Measure first

Idea from the chat conversation: the handoff names the job, so the builder opens exactly the pages for it.

In this repo:

- Job names would be the rows of each skill's "Your page" table (the dashboard has five).
- The interview page would list them under "The brief". Main would put one in the brief row.
- The builder would go straight from the map to that row's page.

Why this is not recommended yet:

- The maps are 69 to 79 lines and the builder reads one anyway. Picking a row from five is not hard.
- It gives main a second list of names to keep in step with the skills. More drift surface (P3 would guard it).
- "Never how" is a rule this repo holds firmly. A job name is close to the line: "add a section" is what; "use `add-a-section.md`" is how. Keep to the job's name, never the page.

Measure before deciding:

- From one or two existing builder transcripts (the export tests keep them, if their analysis shows which files a builder read): how many reference pages did the builder open for a one-page job?
- One page: drop P4.
- Several, repeatedly: build P4 for that deliverable only, then compare.

### P5. Say what cannot be built on the interview pages (G5). Optional

- A short "Cannot" list on each interview page: limits only.
- Not a menu of options. The dashboard interview page says a clear request gets no alternatives and no extra options. A list of limits does not conflict with that; a list of choices would.
- The limits must come from the skill's own pages and tool, read by a builder or reader, and be confirmed by James. Do not invent them. The examples in section 4.2 are made up.
- Where a limit already lives on the interview page (a report takes no filters; a control in a report only for six values or fewer is in `design-advisor`), leave it where it is.
- Build only if James has seen the round trip in G5 actually happen. If builders rarely report `not done:` for something main signed off, skip this.

### P6. A reviewer (G6). Open question, not a proposal

- The chat conversation's general advice: keep review separate from building, because a fresh context catches what the builder's own does not.
- This repo's answer so far: each output's `check.py` (mechanical, always run, cheap), main checking the builder's reply against "done when", and `commentary-auditor` for the one place where judgement is checked.
- A general reviewer would cost a second sub-agent run per item. It would earn that only for faults the checks cannot see: a title that says more than the figures show, a section that does not answer its stated purpose, a brief item quietly narrowed.
- Suggested: no change now. If the orchestration test's feedback report or real use shows that kind of fault getting through, that is the evidence for one. It would be read-only, given the brief row, the "done when" and the files changed, and it would reply in the builder's own line format.

## 7. Decisions for James

| # | Decision | Default if not answered |
| --- | --- | --- |
| D1 | P1: flag (Option A), move (Option B), or leave as is | Option A for `dashboard`, `reports`, `presentation` |
| D2 | P1: does `design-plus` get the flag too? If yes, who changes the library itself: `/design-plus` by hand, or `design-librarian` | Leave `design-plus` as is |
| D3 | P2: build it? If yes, where does a small change get the read-first path: a short table in the output style, or a fallback table kept in the builders | Do not build until another kind of deliverable is planned |
| D4 | P3: build it? Where does the script live | Build it; `.claude/skills/work-build/scripts/toolkit_check.py` |
| D5 | P4: measure, and from which transcripts | Measure only when a test run is happening anyway |
| D6 | P5: has the round trip happened often enough to matter | Skip |
| D7 | P6: any sign of faults the checks miss | No change |
| D8 | After P1: when main truly needs something from a builder's map, does it read the file by path or send a `reader` | A `reader` |

## 8. Adding a new kind of deliverable: what is touched today

From the files read. A list to check, not a guarantee.

1. `.claude/skills/<new>/SKILL.md`: the map. What it is on disk, what always holds, the commands, the job table. Short.
2. `.claude/skills/<new>/references/*.md`: one page per job or topic. Point at another skill's pages where the rules are the same (as `reports` does with `dashboard`).
3. `.claude/skills/<new>/starter/` if it has one. Then `design-plus/scripts/build-index.js` if the starter shares tool files with the dashboard starter.
4. `.claude/skills/work-grill/references/interviews/<new>.md`: what to read first, what to ask, what to say and never ask, what the brief holds.
5. `.claude/skills/work-grill/SKILL.md`: the "Interview templates" row names each page.
6. `.claude/output-styles/main-agent-instructions.md`: the line listing the interview pages by name; the line listing the deliverable skills by name; the skill table if main ever loads it.
7. `.claude/skills/work-build/SKILL.md`: "Each builder is told", the list of skill names.
8. `.claude/agents/builder-sonnet.md` and `builder-haiku.md`: a "Your page" row each. (P2 removes this step.)
9. `CLAUDE.md`: "Installed" and "Project layout" if the new output has its own folder or map file.
10. `README.md`: the Skills table.
11. The skill's frontmatter: `disable-model-invocation: true` if P1 Option A is in force and only builders read it.
12. Run the P3 check, if built.

Eight to ten files for one new kind. P2 and P3 exist to make that list shorter and safer.

## 9. Turning an existing fat skill into this shape

For a skill written elsewhere (James's work repo, an older toolkit) that still holds everything in one `SKILL.md`. The deliverable skills in this repo have already been through this.

1. List who reads it today: main, a sub-agent, both.
2. Mark every line as one of:
   - Ask: something to settle with the user before building.
   - Limit: something that cannot be made.
   - Rule: holds for every job.
   - Job: steps for one kind of change.
   - Reference: detail looked up while building.
   - Standard: true of more than this domain.
3. Ask and Limit lines -> main's page for the domain. Add the handoff form.
4. Rule lines -> the top of the builder's map. Keep it to what a builder would get wrong without being told.
5. Job and Reference lines -> pages by topic. One page per job only where the job has ordered steps.
6. Standard lines -> the shared file every agent reads (here `CLAUDE.md`), once.
7. Write the job table on the map. Every reference page must be reachable from it or from a page it names.
8. Give each side a pointer to the other, as this repo does: the map names the interview page and says to review it in the same change.
9. Decide discoverability: is there any reason the main conversation should see this skill listed? If not: the flag, or keep it out of `skills/`.
10. Check the two pages share names. Every piece, job, control or option named on main's page appears under the same name on the builder's side.
11. Delete from the old skill everything that moved. Nothing is kept in two places.
12. Try it with a fresh builder that has only the handoff. What it reports as `missing:` is what the split dropped.

Signs the split is wrong:

- Main's page explains how something is built: move it.
- The builder's map asks a question of the user: move it.
- The same sentence is on both: one of them is a copy. Keep the one whose reader acts on it.
- A builder reads three pages for a one-line change: the job table is not specific enough, or the brief did not say which job (see P4).

## 10. Suggested first prompt for Claude Code

> Read `plans/agent-skill-architecture.md`. Do not build anything yet. First, check its section 5 against the repo as it is now and tell me anything that is wrong or out of date. Then re-read the two Claude Code docs pages it links and tell me if anything in its section 3 has changed. Then show me a plan for P3 (the check script) and P1 Option A (the flag on dashboard, reports and presentation), with my decisions D1, D2, D4 and D8 as questions. Work on a new branch.

Why these two first: P3 changes no behaviour and shows what is already broken. P1 Option A is three lines and answers the question James started with. P2, P4 and P5 wait on evidence.

## 11. What was said in the chat, for the record

In order. So a later reader can see how the design was reached and where this file departs from it.

1. Same skills for every sub-agent, or main reads and hands out? Neither: each sub-agent gets a narrow set; main routes.
2. Where do skills live if main should not discover them? First answer: plain files outside the skills folder, because the flag that hides a skill from main also blocks preloading it into a sub-agent.
   - Revised here after reading the repo: these builders do not preload and have no `Skill` tool. They read by path. So the flag costs nothing and moving files is not needed. P1 Option A, not Option B.
3. Main sometimes needs some understanding: one interview skill with a page per domain. This repo already had it.
4. Why domain-specific builders at all? General ones. This repo already had them.
5. Is a shared options file the entry point for both sides? No: two entry points, one per side, sharing only names. A shared file is worth having only when one menu serves several domains, is long, or changes often.
6. Restructure the reference pages by action? No: by topic, with a job table. Builders learn what to read from their own body, the handoff and the index, not from their description.
7. The chat suggested a required `job` field in the handoff. Downgraded here to "measure first" (P4), because this repo's maps are short and its "never how" rule is deliberate.
8. The chat suggested "can build / cannot build / defaults" menus on main's page. Narrowed here to limits only (P5), because this repo's interview pages deliberately avoid offering alternatives.
9. The chat suggested a general reviewer. Left as an open question here (P6), because this repo's checks may already cover it.
