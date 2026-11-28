# Grill

Interview the user until you both understand the work the same way. This is the gate: build nothing before it ends.

## Before the first question

- Existing project: read its map, plan, `project-log.md` and `braincite.md`.
- No `braincite.md`, and the ask is clear enough to describe in a few sentences: run `brain-cite` now, not after the interview. Then read the sections it lists that bear on method.
- Send the lookups you already know you need (what the data files hold) with the first round; do not wait for them.

## Method

- Map the work as a **design tree**: every decision branches into the decisions that hang off it.
- Work in **rounds**. The **frontier** is every decision whose prerequisites are settled: the questions you can ask now without guessing at answers you have not heard.
- Ask the whole frontier in one round. Number each question and give your recommended answer. Word each so "yes" accepts the recommendation. Then wait.

```
❓ **Q1** - **<title>**: <the question; choices where there are some>

➡️ <your recommended answer>

---

❓ **Q2** - **<title>**: <the question>

➡️ <your recommended answer>
```

- Each round's answers reshape the tree. Recompute the frontier and ask the next round.
- A question that depends on another still open in this round waits for a later round.
- Skip any question the request, the map or the plan already answers.
- A method, definition or threshold the wiki settles is not a question, and not yours to recommend. State it in the plan with the page it came from. A default the wiki lets someone change is still the default: state it, do not ask.
- What the user tells you is taken as true. Never send a lookup to test it; if a lookup made for another reason contradicts it, say so.
- The wiki is silent, disagrees with what the user said, or cannot be followed with this data: that is a question for the user, with the wiki's position stated in it.
- Done when the frontier is empty: every branch visited, nothing silently assumed.

## What to cover

An interview template for this kind of work (the skill's table) comes first. Then make sure these are settled:

- What is being made, and what it is for.
- Scope: what the project covers and what is out, in the user's words (the plan's Scope line, not Choices).
- Who it is for, what it should answer, how we know it worked. "Exploration" is a fine answer.
- Data: which sources, by path or name, and anything live or too large to copy.
- A report, deck or dashboard: what it draws on (`outputs/brief.md`). A file handed over with no project needs no project plan.
- A dashboard: its units. How money, rates and counts are shown (the Units line of `outputs/dashboard-plan.md`). Recommend one; the user confirms.
- How the work breaks into items, and how hard each is: that decides which builder gets it.
- Scripts: how they split by purpose (the Scripts rule in the workspace `CLAUDE.md`).
- A project: Rerun, one of three values, with the window each run covers (`outputs/project-plan.md`). Infer it when the request says (a tracker rebuilt when data lands, nothing handed out per period: `in place`); ask only when unclear. Never assume monthly.
- A version that is not a calendar period: a short lower-case name the user gives (`2027-q1`, `renewal-2027`, `v2`).
- A relayed rule: who set it and the date, not a role (`outputs/project-plan.md`).
- What is out of scope.
- An answer nobody has yet: record it as `Open: <question>` in the plan or brief, and move on.

## Facts are your job

Decisions are the user's. Facts you get looked up; never ask the user for one that can be found.

| Fact about | Get it from |
| --- | --- |
| The wiki, where `braincite.md` names a section | Read that section yourself |
| The wiki, no entry | Run `brain-cite` again for that topic (several related questions can be one topic). It adds entries to `braincite.md`; read the sections it lists. Nothing added: a Gaps line, and the question goes to the user |
| A script, or any other project file that is not data, the map, the plan or `braincite.md` | One `reader`, given the one question and the path |
| The data itself (a count, a range, what a column holds, any value inside an Excel or parquet file) | One `builder-haiku`, told to run it, save nothing and reply with the figures |

- You do not open scripts or data yourself. Note the path; send the question.
- A data lookup's instructions hold four things and no more: the project folder; the figures wanted, as a list; "run inline, save nothing, change nothing"; and the absolute path of this skill's `references/analytics.md` as the page to follow. No wiki paths unless the figures depend on a wiki definition. No reply format: the builder has it.
- One question per sub-agent. A data lookup's question may name two files (a join, a comparison). Two questions: two sub-agents, sent together.
- Do not wait on a lookup: only the questions that depend on it wait, for the next round. Ask the rest of the frontier now, and say which questions are being held and why.
- What a lookup saw in the file itself (grain, a missing field, a fixed past event) that a Choice rests on or a newcomer needs: a `project-log.md` row, with the plan. Source: file and column. Checked: blank, or the lookup's date when new data could prove the row wrong.
- A count from a lookup is kept only inside the reason of the Choice it explains, `(quick check, <month year>)`. No list of checked numbers.
- A count that is a takeaway: on the brief's "Answers wanted", so the kept script prints it.

## When it ends

1. Draft the plan or brief from the output template (the skill's table) and show it for the user to confirm. A report, deck or dashboard: its storyline and then its visuals are agreed first, in that order (`outputs/brief.md`); the brief comes after.
2. On their yes: write `plan.md`, the map and `project-log.md` (a project plan only; a brief is never saved). Not before.
3. Then `references/build.md`.
