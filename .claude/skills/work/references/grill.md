# Grill

Interview the user until you both understand the work the same way. This is the gate: build nothing before it ends.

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
- Done when the frontier is empty: every branch visited, nothing silently assumed. Then state what was agreed in one short list and ask the user to confirm. Build only on their yes.

## What to cover

Start from the row for this kind of work in the skill's "Interview templates" table, then make sure these are settled:

- What is being made, and which row of "Output templates" it comes out as.
- Who it is for, what it should answer, how we know it worked. "Exploration" is a fine answer.
- Goals with a date, rise, rate, "material" or "fastest": the date basis (when it happened or when it was paid), the periods compared, any threshold.
- Data: which sources, and anything live or too large to copy.
- Scripts: how the work splits by purpose (the Scripts rule in the workspace `CLAUDE.md`).
- What is out of scope.
- An answer nobody has yet: record it as `Open: <question>` in the plan's Choices, and move on.

## Facts are your job

Decisions are the user's. Facts you look up; never ask the user for one you could find.

| Fact about | Get it from |
| --- | --- |
| The wiki, where `braincite.md` names a page | Read that section yourself |
| The wiki, no entry | One `brain-context-analyst`, given the one question |
| A script or project file you have not read | One `reader`, given the one question and where to look |
| Data | Look at it yourself, as `analysis` says |

- One question per sub-agent. Two questions: two sub-agents, sent together.
- Do not wait on a lookup: only the questions that depend on it wait. Ask the rest of the frontier now.

## When it ends

1. A new item, a rescope or a new kind of output: `references/set-up.md` (map and plan).
2. No `braincite.md` in the project: run `brain-cite`.
3. Then `references/build.md`.
