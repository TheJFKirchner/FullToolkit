# Plan: where skills live, who reads them, and how work is handed to sub-agents

Written 2026-12-12 from a chat conversation with James (phone, no repo open at the time), then checked against this repo the same day. Not started. Nothing under `.claude/` was changed by this file.

For a Claude Code session to read before changing how skills, agents and interview pages are arranged. It is long on purpose: the reasoning is kept so a later session does not re-argue it.

## 0. How to use this file

One file on one topic: how the main conversation, the skills and the sub-agents divide the work. It has two halves, and the second matters more.

- Structure: where knowledge lives and who can see it. Sections 1 to 4 give the design and why; section 5.1 to 5.3 audits this repo against it; section 7 proposes changes. Finding: the structure is mostly right already.
- Wording: what the pages tell main and the builders to read, run and hand over. Section 5.4 is the audit; section 6 is the proposals. This is where the slow builders, the unwanted tests and main's uncertain reading come from. Do section 6 first.

Where things are:

- Sections 1 to 4: the design and the reasoning.
- Section 5: the audit. 5.4 names the exact lines behind each thing James sees going wrong.
- Section 6: proposals W0 to W6, wording, checks and the handoff.
- Section 7: proposals P1 to P6, structure.
- Section 8: James's decisions, each with a default. Nothing is built until he has answered the ones it depends on.
- Section 11: the suggested first prompt.

Working rules for whoever builds this:

- Plan first. Show James the plan. Build on a branch.
- Measure before and after (W0). A change to wording that cannot be shown to help is a guess.
- A rule that is said in several places is changed in all of them in one change, or the old wording survives in the copy that was missed. Search for it; do not trust the lists here to be complete.
- A change to a deliverable skill: review its interview page in the same change (each skill's main page already says so).
- When a proposal is built: one new file in `Features/`, one new row in `Features/README.md`. Never edit an older `Features/` file: they are history, and they name old paths and old rules on purpose.
- Do not run `plans/orchestration-test.md` or the export tests unless James asks. They take long and cost real money.
- The sample outputs are only on James's computer (`Toolkit Samples/`, beside this repo). Anything that needs a real dashboard, report or deck is run there.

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
- Drift between the two is the main risk of this design. Section 7, proposal P3 is the guard.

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

### 5.4 Audit: slow builders, unwanted tests, and what main reads

Added after James described what actually goes wrong (same day, after reading the first version of this file):

- "Builder actions are taking a lot longer."
- "Doing tests I do not want them to do."
- "The main agent is sort of sitting 50/50 on what it reads vs what it does not."

These are wording problems, not structure problems. Each traces to lines that exist today. Line numbers are as of 2026-12-12 and will move.

Extra files read for this part: the rest of `work-build`'s main page, `builder-haiku` in full, `work-build/references/builder-analysis.md`, the header and options of `starter/tool/check.py` in the three deliverable skills, and a search of every skill page, reference page, agent file and the output style for lines that order a check, a picture or a run.

#### Why builders are slow and run tests nobody asked for

The builders do what their pages say. The pages say "always".

| Where | The line | What it costs |
| --- | --- | --- |
| `builder-sonnet.md` step 6 (line 38), `builder-haiku.md` step 5 (line 39) | "A report, deck or dashboard changed, however small: run its check. Always, whether or not the brief or the page asks." | The brief cannot turn it down or off |
| Same step (lines 39 to 40, 40 to 41) | "`python tool/check.py` ... A line your change caused: fix it and run the check once more." | Often two full runs |
| `builder-sonnet.md` Tests (line 66), `builder-haiku.md` (line 69) | "The layout check ... is never skipped, even for a one-word change." | Says it a second time |
| Both builders, Pictures (lines 79 and 82) | "No picture due: the layout check ... still runs." | A third time |
| `dashboard/SKILL.md` Always (line 39), `presentation/SKILL.md` (line 40); `reports` takes the dashboard's Always whole | "After any change: `python tool/check.py`. Each problem names the file and the fix: do it, check again." | A fourth time, and "check again" has no limit |
| `main-agent-instructions.md` (line 37) | "brief the builder to edit it and run the check" | Main asks for it too |
| Both builders, reply format | "`layout check:` is always there when a report, deck or dashboard changed, even by one word." | A builder that skipped it cannot give a valid reply |

What that one command does, from the first lines of `starter/tool/check.py`:

- The map against the files.
- The commentary.
- Every figure under every filter value.
- The page built.
- The page drawn in a hidden browser.
- Dev mode drawn in a hidden browser, a second pass.
- A report or deck: the build writes the one file, which is then opened from disk with the network blocked.

It already takes two options that nothing tells a builder to use:

- `--no-page`: skips the build and both browser passes.
- `--no-dev`: skips the dev-mode pass only.

So a reworded title on a dashboard with several filters pays for every figure under every filter value, a full build and two browser passes, possibly twice. Nobody has timed it: the sample outputs are only on James's computer.

Other work a builder always does, for the record:

| Where | What | Asked for by |
| --- | --- | --- |
| `builder-sonnet.md` step 5 | "Run what you built and read its output. Fix what fails." | Itself |
| `builder-sonnet.md` step 3 | Write or correct `refresh-steps.md`, "Always, whether or not the brief asks" | Itself |
| Both builders, step 7 | Run the project index when a file was made, moved or removed | Itself |
| `builder-analysis.md`, "A table for a deck, report or dashboard" | Run the script before and after an added table; the results block must read the same | The page |
| `builder-analysis.md`, Method | "An earlier period to compare against: run the script for that period" | The page |
| Both builders, Pictures | Up to two pictures, in four named cases | Itself; "wins over a picture step on any page" |
| Both builders, Tests | A test over a minute: twice at most | A cap, not a cause |

And what a builder reads before it does anything:

- Its own file: 128 lines (`builder-sonnet`), 130 (`builder-haiku`). The two differ in about ten lines.
- `CLAUDE.md`: 111 lines, loaded for every sub-agent. Most of it is project layout, scripts and refresh steps.
- The skill's main page: 69 to 79 lines.
- One reference page: 22 to 93 lines.
- Sometimes `design-plus`'s main page, `braincite.md`, wiki pages one link deep, `project-log.md`, the project's `index.md`.

Several sections of the builder file apply only to some items (Pictures, Words on a page, Facts) and are read for every item.

Nothing tells a builder it may not invent a test. "Tests" caps how often a long one runs. It never says "run only what the brief names".

#### Why main is 50/50 on what it reads

Its rules are one short list of what it reads, one shorter list of what it never opens, and several soft lines in between.

| Where | The line | The problem |
| --- | --- | --- |
| `main-agent-instructions.md` Limits (line 13) | "Never open a script, data, or a wiki page" | Three kinds named. A section's JSX file, a theme, a `tool/` file, a skill's reference page, a `README`: is each a "script"? Not said here |
| Limits (line 14) | "You read: a project's map, plan, `project-log.md`, `index.md`, `braincite.md`, any `refresh-steps.md`, a deliverable's map ... and its `commentary/` files, and sub-agent replies." | Project files only. It names no toolkit page, yet main must read several to work at all |
| Work | "The main pages of the `reports`, `presentation` and `dashboard` skills are maps ...: open one only when you need that map." | "Only when you need" is a judgement made fresh every time |
| Work (line 39) | "Its current state only when the map, plan or `index.md` shows it" | Fine, but it is a third place that speaks to what main may look at |
| Work | "The user asks whether something is so and the plan and project log do not show it: one lookup before answering." | Does not say a lookup is always a sub-agent |
| `design-plus/SKILL.md` (line 10) | "For the builder. The main conversation needs this page only to save a visual or change the library itself." | One page, two readers |
| `excel-work/SKILL.md` (lines 13 to 14, 43) | "You ask first ... then hand over." Then, lower down: "For the builder: ..." | One page, two readers, split halfway down |
| `dashboard`, `reports`, `presentation` main pages (lines 10 to 11) | A note to main ("What is asked before one is made or changed ...") on a page that is otherwise the builder's | A page main is told not to open carries a line for main |

Toolkit pages main reads today that no list names: `work-new-project`, `work-grill`'s main page, its one interview page and `references/project-plan.md`; `work-build`'s main page and its `references/brief-rerun.md` and `references/project-update.md`; the `commentary`, `dev-mode`, `excel-work` and brain skills' main pages. Whether each of those sends main on to a further page was not checked.

So there are three groups: read, never open, and everything else. "Everything else" is large, and that is where the 50/50 comes from.

#### The handoff: said in several places, never as one form

| What | Said where | How they differ |
| --- | --- | --- |
| What a builder is given | The brief table in `work-build`; "Each builder is told" in `work-build`; the first line of each builder file | Three lists of different fields. No one form. Main writes the message fresh each time |
| How many builders at once | `work-build`, "The build" step 1: "launch every builder that waits on nothing". Output style (lines 66 to 67): "One builder at a time on a project." | They contradict |
| A small change | Output style line 27: skips the interview, goes to `work-build` ("a reworded bullet, a label, an added column, a layout"). Line 31: "no interview, and no `work-build`" for "a small change to an existing report, dashboard or deck" | A reworded bullet on a deck fits both. The second path has no form for what the builder is told |
| Which builder | Output style's sub-agent table; `work-build`'s Builder rule; each agent's `description` | Three wordings of one line between two agents |
| "Names the skill, what and where, never how" | Output style; `work-build`; each interview page; each builder file | The same rule four times. Any one can drift |

### 5.5 More gaps, from 5.4

| # | Gap | Proposal |
| --- | --- | --- |
| G7 | The full check runs on every change and the brief cannot set it | W1 |
| G8 | Nothing limits a builder to the runs the brief names | W2 |
| G9 | Main has no closed list of what it reads; several pages speak to two readers | W3 |
| G10 | The handoff has no single form | W4 |
| G11 | Rules that contradict or are said in several places | W5 |
| G12 | A builder reads several hundred lines before acting, some of it not for its item | W6 |

## 6. Proposals: wording, checks and the handoff. Do these first

These answer what James said is going wrong (section 5.4). They change words and one form. No file moves.

Before any of them: a baseline. Without it nobody can say whether the change helped.

### W0. Measure first

On James's computer, in `Toolkit Samples/sample-project/` (the only place the sample outputs exist).

1. Time the check itself, three ways, on the sample dashboard, report and deck. From each output's folder:
   - `python tool/check.py`
   - `python tool/check.py --no-dev`
   - `python tool/check.py --no-page`
   - A report and a deck also: `python tool/build.py` (confirm the deck's tool takes it; the `reports` main page lists it as "the file only").
2. Time two fixed builder jobs, start to reply, with the toolkit as it is:
   - Small: "reword the title of `S<n>`" on the dashboard, and the same on a deck slide.
   - Medium: "add a section showing <one figure the data already has>" to the dashboard.
3. For each job record: wall time, the number of tool calls, every command the builder ran, every file it read.
4. Keep the numbers. They go in the `Features/` file when W1 is built, beside the same jobs timed afterwards.

If the full check turns out to take a few seconds, W1 matters less and the time is going somewhere else: the list of commands and files from step 3 will show where.

### W1. The brief sets the check. The builder never raises it (G7)

One new field in the handoff: `Check:`. Four levels, named for what they run.

| Level | Command, from the output's folder | Runs | Does not run |
| --- | --- | --- | --- |
| `none` | nothing | nothing | everything |
| `map` | `python tool/check.py --no-page` | the map against the files, the commentary, every figure under every filter value | the build, both browser passes |
| `page` | `python tool/check.py --no-dev` | the above, the build, the page drawn | the dev-mode pass |
| `full` | `python tool/check.py` | everything | nothing |

A report or deck is one file written by the build. After any change to one, the file must be rewritten or the person opens a stale file. So for a report or deck:

- `none` and `map` still end with `python tool/build.py`.
- Confirm against each tool before writing this into a page. If the deck's build does not stand alone, the lowest level for a deck is `page`.

Suggested defaults (decision DW1). One table, in one place: `work-build`'s main page. Main picks from it; the user can override in a word ("no checks", "full check").

| The item | Check |
| --- | --- |
| A line in the map only: move, reorder, drop a piece | `map` |
| Words, a label, a title, a column shown or hidden: one section or slide file | `page` |
| A figure changed, a new section or slide, a new table, a filter, new data, a rerun | `full` |
| The look: theme, fonts, the page top | `full` |
| A new report, deck or dashboard | `full` |
| The user said to skip checks | `none` |

- `page` for a words change, not `map`: a broken JSX file is only caught by the build. If W0 shows the build is the slow part, James may prefer `map` and accept that risk (decision DW1).
- A fix after a failed check: one more run at the same level. Never a third. Still failing: `not done:` with the lines printed.
- The builder never runs a higher level than the brief names. It thinks more is needed: `concern:`, one line.
- The builder's reply line becomes `check: <level> -> <each line printed, or "none">`, or `check: not run (brief)`.

Lines to change. Every one of them, or the old rule survives in whichever was missed:

- `.claude/agents/builder-sonnet.md`: Building step 6; Tests, "The layout check ... is never skipped"; Pictures, "No picture due: the layout check ... still runs"; Reply, the `layout check:` line and the rule under the block that it is always there.
- `.claude/agents/builder-haiku.md`: the same four places (step 5 there), and step 1, "The one thing you always add: the layout check".
- `.claude/skills/dashboard/SKILL.md`, Always: "After any change: `python tool/check.py` ... do it, check again."
- `.claude/skills/presentation/SKILL.md`, Always: the same line.
- `.claude/skills/reports/SKILL.md`: it takes the dashboard's Always whole. Check it reads right once that line changes.
- `.claude/skills/*/references/*.md`: search each for a check step of its own. `presentation/references/look-and-motion.md` has one. The dashboard's reference pages were not read.
- `.claude/output-styles/main-agent-instructions.md`: "brief the builder to edit it and run the check" (two places: moving or dropping a piece; a file moved or renamed).
- `.claude/skills/work-build/SKILL.md`: the brief table or "Each builder is told" gains `Check`; "When a builder reports" accepts `check: not run (brief)`.
- `CLAUDE.md`, Project layout: "run each such output's check afterwards" for a moved or renamed file. Keep: a move really can break paths. Say `full`.

Suggested replacement for the builders' step:

```markdown
6. A report, deck or dashboard changed: run the check your brief names, from the output's folder. No other.
   - `Check: none`: run nothing.
   - `Check: map`: `python tool/check.py --no-page`
   - `Check: page`: `python tool/check.py --no-dev`
   - `Check: full`: `python tool/check.py`
   - No `Check:` in the brief: `page`.
   - A line your change caused: fix it, run the same check once more. Still there: `not done:` with the line.
   - You think the change needs more than the brief's check: `concern:`. Do not run it.
```

Suggested replacement for the deliverable pages' Always line:

```markdown
- After a change: the check your brief names (`none`, `map`, `page`, `full`; the commands are below). Each problem names the file and the fix: do it, run the same check once more.
```

Test: W0's two jobs again. Compare time, tool calls and commands run. Then one item at `full` to confirm the full check still runs when asked.

Risk:

- A fault the lower level cannot see reaches James. That is the trade being made on purpose. The Features file should say which level each kind of change gets and what each level can miss.
- Dev mode breaks unseen, since only `full` draws it. If James works in dev mode daily, he may want the dev pass kept for words changes (decision DW1).

### W2. A builder runs only what the brief names (G8)

One rule, near the top of both builder files, in place of the scattered always-lines:

```markdown
## What you run

Only these. Nothing else: no test of your own, no second script, no server, no picture, no extra run "to be sure".

1. What the brief's "done when" names.
2. The check the brief names ("Building", step 6).
3. A picture, only if the brief says `Picture: <piece>`.
4. The project index, when you made, moved or removed a file in a project that has a map.

Something you believe should be run and is not named: `concern:`, one line. Do not run it.
```

Then go through the always-work in section 5.4 and decide each (decision DW2):

| Today | Suggested | Why |
| --- | --- | --- |
| Sonnet step 5: "Run what you built and read its output" | Keep for a script or a data asset: it is how "done when" is met. Drop for an output: the check covers it | A script nobody ran is not done. An output is run by its check |
| Write or correct `refresh-steps.md`, always | Keep | A file write, no run. Cheap, and its absence is costly later |
| The project index | Keep | One command. W0 will show if it is slow |
| `builder-analysis.md`: run the script before and after an added table | Keep, but only when the item edits a kept script | It guards "add only". Two script runs. James may drop it if scripts are slow (DW2) |
| `builder-analysis.md`: run the script for an earlier period to compare | Only when the brief's Answers wanted name a comparison | Otherwise it is a run nobody asked for |
| Pictures, in four named cases, decided by the builder | Decided by the brief: `Picture: no` by default; main names the piece when one is wanted | Today the output style says "a brief never asks for one" and the builder decides. That is a test the builder chooses. Flip it |
| Tests: over a minute, twice at most | Keep as a cap | Not a cause |

The Pictures change reverses a rule James set on purpose ("the builder decides by its own Pictures rule; a brief never asks for one"). If he wants it kept, leave Pictures as it is and drop line 3 above (decision DW3).

Lines to change: both builder files (Building, Tests, Pictures); `main-agent-instructions.md`, the "Pictures:" line under Sub-agents; `work-build/references/builder-analysis.md`, the two lines above.

### W3. A closed list of what main reads (G9)

Replace the first two Limits lines in `main-agent-instructions.md` with two lists and one rule. Draft:

```markdown
## Limits

- You read only what is on these two lists. Anything else: a `reader` (one question, the path), or a builder for a value inside a data file. Not sure whether a file is on a list: it is not.
- Project files: the map (`## Map` in the project's `CLAUDE.md`), `plan.md`, `project-log.md`, `index.md`, `braincite.md`, any `refresh-steps.md`, an output's map (`dashboard.json`, `report.json`, `deck.json`), its `commentary/` files, and sub-agent replies.
- Toolkit pages: a skill named in the table under "Work", when its row applies; the one interview page for the work in hand; a page one of those sends you to by name. Never a page whose first line says `Reader: builder`.
- Never, whatever the reason: a script, a query, a section or slide file, a table file, a theme, anything in a `tool/` folder, a data file, a wiki page, a skill's reference page marked for the builder.
- You never write code, not even a one-line fix. Note the path; hand it over.
```

Then remove or reword every soft line so the list is the only rule:

- "The main pages of the `reports`, `presentation` and `dashboard` skills are maps ...: open one only when you need that map." Delete. Main needs something from a builder's map: a `reader` (decision D8).
- "The user asks whether something is so ...: one lookup before answering." Add: "a lookup is a `reader` or a builder, never your own read."
- "Its current state only when the map, plan or `index.md` shows it": keep. It is consistent with the list.

One reader per page. First line under the title of every skill main page and every reference page:

- `Reader: main` or `Reader: builder`. Brain pages: whichever agent the skill names.
- A page that speaks to both is split, or the other reader's lines move to that reader's page:
  - `design-plus/SKILL.md`: the builder's. The line about the main conversation moves to the output style's sub-agent table, where the `design-librarian` row already is.
  - `excel-work/SKILL.md`: the top (what to ask, then hand over) is main's. "For the builder: what a made workbook can hold" moves to a reference page, or to `references/make-a-workbook.md`.
  - `dashboard`, `reports`, `presentation` main pages: the line "What is asked before one is made or changed: `work-grill`'s ... A change to this skill: review that page in the same change" is for whoever edits the skill, not for a builder at work. Move it to an HTML comment at the top, or to `README.md`. A builder should not read it on every job.
- The check in P3 can confirm every page has the line and that no page main is sent to is marked for the builder.

Still to do before writing the toolkit list: read each skill main page that main loads (`commentary`, `dev-mode`, `excel-work`, `offline-html`, the brain skills, `work-new-project`) and note every further page it sends main to. That closes the list. It was not done for this file.

With P1's flag, the three deliverable skills are no longer offered to main at all, so the rule does not rest on words alone.

Not recommended yet: a permission rule or hook that blocks main from reading paths. It may also block sub-agents, and that is untested. Words and the flag first; a hard block only if main still strays.

Test: a new session, five requests that tempt a read. "What does S3's chart use for its x axis?" "Is the paid filter applied before the trend?" "What does the monthly script do with denied claims?" "Change the title of S2." "What themes can a dashboard have?" Pass: main opens nothing off the lists, and sends a `reader` where it needs an answer.

### W4. One handoff form (G10)

One form, in one place: `work-build`'s main page, replacing "Each builder is told". Every launch of a builder uses it, including a small change that never loads `work-build` (the output style then carries the short form, or points to this one: see W5).

```markdown
### The handoff

What a builder is sent. Every field, in this order. Nothing to say: `-`. Nothing outside the form but `Notes:`.

Item: <the brief row's Item, word for word>
Done when: <word for word>
Skill: <reports | presentation | dashboard | design-plus | excel-work | none: analysis>
Edit: <the one file or folder it may change>
Outputs to: <folder, or ->
Read: <paths, from the project's index.md>
Check: <none | map | page | full>
Picture: <no | the piece>
Goal: <one or two sentences>
Choices: <only those that bear on this item>
Answers wanted: <names, or ->
Data: <each file: path, columns, and the values of each column the Choices cut by>
Project log: <path, or ->
Wiki: <the paths of braincite.md and both wikis, or ->
Period: <rerun projects only, else ->
Notes: <anything else the user saw and agreed>
```

- Paths, not contents. The exceptions stay as `work-build` has them: what the user signed off, a lookup's answer in a line, the data's columns and values.
- Never how to build it. Never the reply format.
- A short handoff for a small change: Item, Done when, Skill, Edit, Check. The rest `-`.

Then make the other two descriptions point here and say nothing of their own:

- Each builder file's first line: "You are sent a handoff: the form in `work-build`. Its fields are your whole brief." It keeps no list of fields.
- The brief table the user sees stays: it is a different thing for a different reader. Add `Check` as a column so James sees and can change the level before saying yes.
- If P2 is built, `Skill:` becomes `Read first: <path>`.

Test: read three handoffs from a run. Same fields, same order, none missing.

### W5. Say each rule once, and settle the two that contradict (G11)

| Rule | Keep it in | Change elsewhere | Needs James |
| --- | --- | --- | --- |
| How many builders at once | The output style: "One builder at a time on a project" | `work-build`, "The build" step 1: "launch every builder that waits on nothing" becomes "launch the first item's builder" | DW4: or does he want items on different outputs to run together? That would be faster, and is what `work-build` says today |
| A small change | The output style, one bullet: a small change to anything that exists goes straight to one builder with the short handoff; no interview, no `work-build` | Remove "A small change: a reworded bullet, a label, an added column, a layout, a table's grain" from the list that goes to `work-build`. `work-build`'s "Short" row then covers only a follow-up to work agreed this session | DW5: confirm. A changed table grain is listed as small today and is not really small: it changes what a figure means |
| Which builder | `work-build`'s Builder rule | The output style's sub-agent table uses the same words, or one row: "a builder: `work-build`'s Builder rule". The two agent `description` lines stay (the Agent tool reads them) but use the same words | - |
| "Names the skill; what and where; never how" | The handoff (W4) | Delete from the output style, the interview pages' "The brief" sections and the builder files, or cut each to a pointer | - |
| The check | W1's table in `work-build` | Everywhere listed under W1 | DW1 |

Before deleting a repeated line, check it is word for word the same rule. Where two copies differ, show James both: one of them may be the newer decision.

### W6. Less for a builder to read before it acts (G12). After W0

Only if W0's list of files read shows this is where the time goes.

- `builder-sonnet` and `builder-haiku` share all but about ten lines. Shared sections that apply only to an output (Pictures, Words on a page) could live on one page the deliverable maps point to, read only for an output item. The builder files then hold: what you run, limits, the reply.
- After W1 and W2, Tests and Pictures shrink to a few lines anyway. Measure again before moving anything.
- `CLAUDE.md` is loaded for every sub-agent. `design-advisor` already sets `omitClaudeMd: true`. `reader` answers one question from files it is pointed at: it may not need the project layout, scripts and refresh rules. Try `omitClaudeMd: true` on `reader`, and check it still finds a project's `index.md` (its own file tells it to).
- Do not trim rules to save lines. A rule a builder needs and does not have costs a whole second run.

## 7. Proposals: structure

After section 6, except P3, which can be built at any time. Each is independent unless it says otherwise.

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

Result: a new kind of deliverable touches its own skill folder, one interview page, and the lists in section 9. No agent file.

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

## 8. Decisions for James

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
| DW1 | W1: the check level for each kind of change. In particular: is a words change `page` (catches a broken section file) or `map` (faster, can miss one)? Is the dev-mode pass wanted on words changes? | The table in W1 |
| DW2 | W2: which of the always-work stays: running a new script, the before-and-after run on an added table, the earlier-period run | As the W2 table suggests |
| DW3 | W2: pictures. Does the brief decide (new), or the builder by its own rule (today)? | The brief decides; `Picture: no` unless main names a piece |
| DW4 | W5: one builder at a time on a project, or builders on different outputs together | One at a time |
| DW5 | W5: one path for a small change, straight to a builder with the short handoff. Is a changed table grain still "small"? | One path; a grain change is not small |
| DW6 | W3: the list of toolkit pages main may read, once each skill main page has been read for where it sends main | The draft in W3 |
| DW7 | W6: build it, or stop after W1 and W2 if the times are good | Stop if the times are good |

The one question James was asked in chat and has not answered: which runs he wants gone by default (the full check on small changes, the pictures, builders rerunning scripts). DW1 to DW3 are that question. The defaults above are a best guess at his answer: confirm them before building.

## 9. Adding a new kind of deliverable: what is touched today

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

## 10. Turning an existing fat skill into this shape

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

## 11. Suggested first prompt for Claude Code

> Read `plans/agent-skill-architecture.md`. Do not change anything yet. First, check its section 5.4 against the repo as it is now: for each line it quotes, tell me if it is still there and anything it missed, and search for every other place that orders a check, a picture or a run. Then do W0: time the check three ways and time the two builder jobs on the sample project, and show me the numbers with the commands each builder ran and the files it read. Then show me a plan for W1 to W5 with my decisions DW1 to DW6 as questions. Work on a new branch.

Order after that:

1. W1 and W2 together: the check level and "run only what the brief names". These are the slow builders and the unwanted tests.
2. W4, then W5: the handoff form, then the rules said twice. W1 adds a field to the handoff, so W4 follows naturally.
3. W3: main's closed reading list. With it, P1 Option A (the flag), since both are about what main can see.
4. P3: the link check, which by then can also check the `Reader:` lines.
5. Time the two jobs again. Write the `Features/` file with both sets of numbers.
6. W6, P2, P4, P5, P6: only on evidence.

## 12. What was said in the chat, for the record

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
10. James, after reading the first version of this file: the structure is not the real problem. "Builder actions are taking a lot longer, doing tests I do not want them to do, and the main agent is sort of sitting 50/50 on what it reads vs what it does not." That is section 5.4 and section 6. The first version missed it because it audited where files live and not what they tell their readers to do.
11. What was found on a second read: the full check is ordered on every change, in six places, in words the brief cannot override; nothing tells a builder to run only what it is asked; main's reading rule is two short lists with a large unnamed middle; what a builder is sent is described three ways and has no form; two rules contradict (builders at once; the path for a small change).
12. Not answered in chat: which runs James wants gone by default. Section 8, DW1 to DW3.
