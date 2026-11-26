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
- Done when the frontier is empty: every branch visited, nothing silently assumed.

## What to cover

An interview template for this kind of work (the skill's table) comes first. Then make sure these are settled:

- What is being made, and what it is for.
- Who it is for, what it should answer, how we know it worked. "Exploration" is a fine answer.
- Data: which sources, by path or name, and anything live or too large to copy.
- How the work breaks into items, and how hard each is: that decides which builder gets it.
- Scripts: how they split by purpose (the Scripts rule in the workspace `CLAUDE.md`).
- What is out of scope.
- An answer nobody has yet: record it as `Open: <question>` in the plan or brief, and move on.

## Facts are your job

Decisions are the user's. Facts you get looked up; never ask the user for one that can be found.

| Fact about | Get it from |
| --- | --- |
| The wiki, where `braincite.md` names a section | Read that section yourself |
| The wiki, no entry | One `brain-context-analyst`, given the one question |
| A script, or any project file that is not the map, the plan or `braincite.md` | One `reader`, given the one question and the path |
| The data itself (a count, a range, what a column holds) | One `builder-haiku`, told to run it, save nothing and reply with the figures |

- You do not open scripts or data yourself. Note the path; send the question.
- One question per sub-agent. Two questions: two sub-agents, sent together.
- Do not wait on a lookup: only the questions that depend on it wait. Ask the rest of the frontier now.

## When it ends

1. Write the plan or brief from the output template (the skill's table) and show it. Ask the user to confirm. Build only on their yes.
2. No `braincite.md` in the project: run `brain-cite`.
3. Then `references/build.md`.
