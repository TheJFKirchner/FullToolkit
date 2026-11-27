# Redesign brief: project log and results log

Date: 2026-11-26
Author: James, from a design conversation with Claude
Audience: the coding agent that will restructure the skills repo

## How to use this document

This is a design brief, not a step-by-step script. It records what was decided, why, and what was rejected, so that you can make good judgment calls where the repo differs from what is described here.

Before changing anything:

1. Read the current universal instructions (CLAUDE.md), the output style(s), the subagent definitions, the new-project skill, the presentation skill, and anything that reads or writes the current findings document.
2. Report back what you found and how you plan to map it onto this design, including anything in the repo that this brief does not account for.
3. Wait for approval before editing.

Names used here ("project log", "results log") are working names. See "Open questions" before hard-coding them.

One note on style: this brief is deliberately long because context matters for the redesign. The files you write into the repo should not be. Skill files should stay lightweight, hold key rules only, use terse bullets written for a model to read, and push detail into referenced files.

---

## 1. Where things stand today

The repo covers analytics work. Every piece of work is treated as a project with two parts:

- **A plan**: what the project is and what it is trying to do.
- **A findings section/document**: anything learned that relates to the plan.

How information flows:

- Subagents are instructed to return anything they find that is a **fact** or a **finding**.
- The main conversation distills what the subagents return.
- When a presentation is built, it loads the project plan and the findings.

Where instructions live:

- **CLAUDE.md** holds universal instructions that every agent sees.
- **Output styles** inject context into the main agent only.
- James is deliberate about placing each instruction so it reaches the right agent and no others.
- Today, the fact and finding definitions are written into the descriptions of the subagents and also into the main agent's instructions. They are duplicated.

A session starts with a grilling step that goes back and forth until the work is defined, then a plan is written and worked on in the same main conversation.

### The two existing definitions (these stay)

- **Fact**: a durable item worth adding to the knowledge wiki. Example: "Our team calculates per member per month (PMPM) as this number over that number." A fact, not a finding.
- **Finding**: a specific takeaway related to a project. Example: "The trend for this cut of data is 33%." A finding, not a fact.
- **Both**: an item can be a fact and a finding at once. Example: "We do not have any claims for members in Wisconsin." Whether it counts as a finding depends on the project.

The fact track feeds the wiki and is **not changing** in this redesign.

---

## 2. The problem

"Findings" only fits exploratory work. Three specific gaps came up.

**Gap 1: build projects.** Example: building an inventory data asset for the team. That project is not exploratory and has no questions to answer. It produces decisions and things that were built, not findings. The current shape has nowhere natural to put "we built this table at this grain" or "we chose this source over that one, and why." It is hard to even scope the plan of a build project in terms of findings.

**Gap 2: recurring work.** Example: a monthly trend report that is rerun every month. The findings are about that month specifically. A single running findings document would accumulate every month's numbers forever, which is not wanted.

**Gap 3: two kinds of findings in the same project.** When building a monthly report there are:

- findings about building the report itself (how the data behaves, what the process needs), and
- findings that come out of the report (this month's numbers and takeaways).

These need to be kept apart, without ending up with five documents to maintain (findings, monthly findings, decisions, what was made, and so on). Multiple documents are acceptable. Each one has to have a very specific job.

### An idea that was considered and rejected

Replacing findings entirely with a record of "scripts, their purpose, and how they relate to a goal." Rejected because analysis projects would lose the "what we learned" part. The answer is to widen the record, not swap it.

---

## 3. The design

### Two documents, split by lifespan

Every project has a plan (unchanged) plus two records:

| | Project log | Results log |
|---|---|---|
| Holds | Whatever is true across every version of the project | The answers for one particular version or period |
| Contains | What was built, decisions and why, durable discoveries about the data or process | Takeaways, numbers, and answers to the questions the plan asks |
| How it changes | Describes current state. Entries are updated in place | Written for one version. Never cumulative across versions |
| How many | One per project, always | One per version. A one-off project has exactly one |

**The split is by lifespan, not by type.** This is the single most important point in this brief. It is wrong to read the design as "findings go in the results log, decisions and builds go in the project log." A finding can land in either place:

- "The claims table has no Wisconsin members" is a finding, and it is true next month too, so it goes in the **project log**.
- "January trend for this cut is 33%" is a finding that belongs to January, so it goes in the **results log**.

### The routing test

> Would this still be true if the project were rerun next month on fresh data?

- Yes: project log.
- No: results log.

### Worked examples

| Item | Where it goes | Why |
|---|---|---|
| Built an inventory table at member-month grain | Project log | Something built. True across versions |
| Chose source A over source B because B lags by two months | Project log | A decision with its reason |
| Wrote a script that runs a linear regression on X | Project log | Something built |
| The source table double-counts adjusted claims | Project log | Durable discovery about the data. Probably also a fact for the wiki |
| January trend for this cut is 33% | Results log (January) | Answer for one period |
| Utilization fell in the outpatient category this month | Results log (that month) | Answer for one period |
| Team calculates PMPM as this number over that number | Wiki fact only | Not project-specific |
| No claims for members in Wisconsin | Wiki fact, and project log if it bears on the project | Both a fact and a durable finding |

### Entry types in the project log

Each project log entry ties back to a goal in the plan and is one of:

- **Built**: a durable thing that now exists (a table, a script, a report template).
- **Decision**: a choice that was made, with the reason.
- **Finding**: something learned about the data or process that holds across versions.

Whether to label entries with a type or use three short sections is a formatting choice left to you. Pick whichever keeps the file easiest to update in place.

### Current state, not a diary

This is the failure that sank an earlier attempt, so treat it as a hard rule.

Previously, recorded decisions turned into: "worked on this table Thursday, worked on this table Friday, worked on this table Monday." Earlier project pages filled up with "made this graph, made this chart, changed this colour." None of that is wanted.

What is wanted is one line: "We built this table with this grain." Or: "We wrote a script that does a linear regression on X."

Rules that follow:

- A thing that was built gets **one entry**. When it changes, that entry is rewritten. No new line is added.
- No dates-of-work, no session-by-session activity, no cosmetic changes.
- The "built" category only holds things that outlast the session.
- If an entry would not matter to someone picking up the project in three months, it does not belong.

---

## 4. Folder layout

**One-off project** (build a dashboard, build a slide deck, a single analysis):

```
project/
  plan
  project log
  results log        <- at the project root
  (scripts, data, reports as today)
```

**Periodic project** (monthly trend report):

```
project/
  plan
  project log
  working version of the report   <- the common template: the sections, and how to run it
  versions/
    2027-01/
      results log                 <- January only
      final report                <- the delivered January version
    2027-02/
      results log
      final report
```

Points to hold onto:

- The results log is scoped to a **version or period**, not to a session. The January results log covers the January run however many sessions that takes.
- A one-off project is treated as a project with a single version. That is why the design needs two documents and not five, and why every project has the same shape.
- If a one-off later becomes periodic, move its results log into the first version folder. Nothing else changes.
- A new period's run should read the project log plus, at most, the latest prior results log. It should not load every past period.
- **Promotion**: when a run turns up something durable (for example, a new data quirk discovered while producing February), the main agent moves it into the project log. It does not stay buried in February's results.

Fit these into the existing project folder conventions in the repo. The tree above shows relationships, not required file names.

---

## 5. Where each instruction lives

The goal: everyone shares one definition, and the main agent is the gatekeeper.

### Universal instructions (CLAUDE.md)

Short, high-level definitions only, because every agent needs the same vocabulary:

- What a fact is.
- What a finding is.
- What "built" and "decision" mean as things to report.
- Roughly what each should look like when returned.

Keep this brief. No routing rules, no file names, no examples beyond a line each.

A possible starting draft, to be adapted to the repo's existing wording:

```
Return these when you come across them:
- Fact: durable knowledge, true beyond this project. e.g. how a metric is calculated.
- Finding: a takeaway relevant to this project's plan. e.g. a trend value, a data gap.
- Built: a durable thing you created or changed, and its purpose. e.g. a table and its grain.
- Decision: a choice made, and why.
An item can be more than one. Report it once and say which.
Do not report routine activity.
```

### Subagent descriptions

Remove the duplicated definitions and rely on the universal ones. Add the third bucket to what subagents return: what they built or changed, and why, alongside facts and findings.

Subagents are allowed to over-return. They are not asked to judge durability or decide which file something goes in. That is the main agent's job.

### Output style (main agent only)

This is where the gatekeeping lives:

- The job of distilling what subagents return.
- Good and bad examples of facts, findings, built entries, and decisions.
- The routing test: is it durable, will it hold from run to run.
- Authority to tweak an item, reroute it, or drop it.
- The current-state rule: update the existing entry, do not append a new one.
- Awareness of which kind of session this is (see section 6).
- Promotion of durable discoveries from a run into the project log.

### Skills

Skills hold procedures, not definitions:

- Updating the project log.
- Starting a results log for a new version.
- The new-project skill (section 7).
- The presentation skill (section 8).

The reason definitions are not in a skill: almost every session cares what a fact and a finding are, so the definitions have to be always present, not loaded on demand.

---

## 6. Build sessions and run sessions

A session is doing one of two things:

- **Building or changing the process**: creating the table, writing the scripts, designing the report. Output goes mainly to the project log.
- **Running the workflow**: executing an existing process for a version or period. Output goes mainly to that version's results log, with promotion for anything durable.

A one-off analysis does both in the same stretch of work, which is fine.

The opening grilling step is the natural place to settle which kind of session it is, and it can often infer the answer without asking.

---

## 7. Changes to the new-project skill

The question at project creation is not simply "is this periodic or not." The skill needs to establish how the project relates to the two logs.

In practice this simplifies:

- **Every project gets a project log.** That is never a question.
- The only thing to settle is the results side: one results log at the root, or one per period in version folders.
- That comes down to: will this be rerun on fresh data?
- The grilling step can often infer this. Ask only if it is unclear.
- **Write the answer into the plan**, so later sessions know the project's shape without asking again.

A pure build project (the inventory data asset) may have very little in its results log, or nothing. Whether to create an empty one or create it on first use is listed under open questions.

---

## 8. Presentation step

Today the presentation step loads the plan plus the findings. After the change it loads the plan, the project log, and the relevant results log (the root one for a one-off, the chosen version for a periodic project).

Intent: nothing about how presentations are built needs to be rethought. Only the inputs are renamed and split.

---

## 9. Migrating existing projects

Existing findings documents mostly become results logs.

The exception is anything learned about the build itself, such as a data quirk or a gap in a source. Those would still be true next month, so they move to the project log.

Suggested approach: do not bulk-migrate blindly. Propose a migration for one existing project first, show the before and after, and get sign-off on the pattern before applying it to the rest.

---

## 10. Constraints and known failure modes

These come from earlier iterations of this repo. Respect them even where this brief is silent.

- **No diary.** Covered in section 3. This is the main thing that went wrong before.
- **Capture must stay cheap.** Record-keeping must not update files every turn or meaningfully inflate session context. A past version cost more than the project work itself.
- **No hooks.** Claude Code hooks are not enabled at the company, so nothing here can rely on a hook to trigger an update. Updates happen because the main agent's instructions say so, or because a skill is invoked.
- **Few, specific documents.** Do not introduce additional per-project documents beyond the plan, the project log, and the results log without raising it first.
- **Lean skill files.** Key rules only, terse bullets, detail in referenced files.
- **Right agent, right context.** Keep the existing discipline: universal instructions for everyone, output style for the main agent, skills for procedures.

---

## 11. Open questions

Not settled in the conversation. Raise these, do not guess silently.

1. **Naming.** "Findings" should be retired as the name of the document because it keeps steering the model toward analysis takeaways. The first document is "project log." The second was called "run log" (felt misleading, since it is not tied to one session), then "results," "result log," and "report log." Pick one and use it everywhere. Recommendation: "project log" and "results log."
2. **Relationship to the session facts file.** There is an existing mechanism where the main agent appends facts to a session file that is later filed into the wiki. How the project log and results log sit alongside that file needs to be worked out: whether they are written at the same moment, and whether a durable project finding that is also a fact gets written to both.
3. **Empty results logs.** For a pure build project, create an empty results log at the root for consistency, or create it only when there is something to put in it.
4. **Entry format.** Typed entries in one list, or three short sections (built, decisions, findings) in the project log.
5. **Version folder naming.** Period-based names (2027-01) fit a monthly report. Decide what a non-calendar version looks like.
6. **When the logs get written.** At natural checkpoints, at the end of a session, or on request. Must satisfy the cost constraint in section 10.

---

## 12. Out of scope

- Software-engineering-style projects, such as building a web app. The scope is analytics work. The grilling step would still handle such a project and the findings side could be turned off by hand, but nothing should be designed around that case now.
- The wiki fact track and how facts are filed into the wiki.
- Any change to how the grilling step or planning works, beyond it settling the session type and the project's shape.

---

## 13. Suggested order of work

1. Survey the repo and report the mapping (see "How to use this document").
2. Settle the open questions in section 11, at least naming.
3. Put the short definitions into the universal instructions and remove the duplicates from subagent and main agent descriptions.
4. Add the "built or changed, and why" bucket to what subagents return.
5. Write the gatekeeping section of the output style: distilling, examples, routing test, current-state rule, promotion, session type.
6. Update the new-project skill: always create a project log, settle the results side, record the answer in the plan.
7. Add the periodic layout: working version of the report plus a versions folder.
8. Update the presentation skill's inputs.
9. Migrate one existing project as a trial, then the rest.

## The design in five lines

- Plan stays. Findings document is replaced by a project log and a results log.
- Project log: what is true across every version. Built, decisions, durable findings. Current state, one line per thing.
- Results log: the answers for one version. Root for a one-off, version folder for periodic work.
- Routing is by lifespan, not type: would it still be true next month?
- Everyone shares short definitions. The main agent decides what counts and where it goes.
