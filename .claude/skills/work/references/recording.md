# Recording: the full rules

The main instructions hold the everyday rules. Read this for: an overturned rule, a threshold tried along the way, "note that", a volume warning.

Takeaways and figures are not recorded in the project. They live in what was built (the report, deck, dashboard or export) and in the script's results block. Tell the user; the ones that answer the ask also go in the session document's Findings.

## Choices

- A Choice is a pick between real alternatives where picking differently would change a figure someone reads. "Medical claims only" is the project's Scope, not a Choice.
- No count and no limit. Never join unrelated rules into one line to shorten the list.
- The team's standard method is one line naming its wiki pages, not one line per rule it contains.
- A rule given with no reason: `- <rule> (<who>, <date>)`. Never invent a because.
- What the user tells you is taken as true unless data later contradicts it. Never set out to test it; when a later result contradicts it, say so then.
- A rule that limits what may be shown: when a cut would reveal it indirectly (a group of one, the gap between two figures shown), say so to the user before it is built.
- Form: `- <choice>, because <reason>`, citing the project log row it rests on: `- count each claim's latest version, because claims repeat per adjustment (P1)`.
- A rule the user set: `(<their name>, <date>)`, else `(the requester, <date>)`. A relayed rule: `(<name>, <date>)`; no name: ask once, else `(who: not given)`. Credit a rule or a fact only to the person the user said it came from.
- A quick-check number is kept only inside the reason of the Choice it explains: `- report on product X only, because it is 70% of claims (quick check, November 2026)`. No list of checked numbers.
- A threshold or filter is a Choice only when it ends up in something kept: a column of a saved table, a figure in a hand-out. One line each, rewritten in place, never a second. Values tried along the way: nothing.
- Not a Choice: what a page or table shows, or its layout (which months, which rows, an order).
- A rule overturned from a period on, data unchanged: only the Choice changes, as two short lines:
  - `- since 2026-09: reversals shown as negative, because finance requires it (Priya Shah, 2026-11-26)`
  - `- until 2026-08: reversals left out`
  - The project log row stays.

## Project log

No approval asked. **Volume is the sign of failure**: write only what a newcomer must know to read the data right, never a copy of a script's output.

`project-log.md`, beside the plan: what the data or process does, true across every version. Current state, not a diary: one row per subject.

```markdown
# Project log

| ID | Holds true | Plan item | Source | Checked |
| --- | --- | --- | --- | --- |
| P1 | The claims file has one row per adjustment, so a claim id repeats once per adjustment. | All | `inputs/claims.csv`, columns `claim_id`, `adjustment_no` | |
| P2 | Each member has one enrolment span. | Goal 1 | `inputs/members.csv`, columns `member_id`, `start`, `end` | 2026-11-27 |
```

- Holds only behaviour, definitions, structure, and fixed past events that change how the data is read ("West joined in January 2026"). Only what a newcomer must know, not every column.
- Never a count or dates tied to a data window ("241 in the file", a file's first and last dates).
- Never a rule: that is a Choice citing the row.
- **Checked** is blank by default. Only a row that new data could prove wrong (P2) gets a date: the day last checked against data. A fixed fact (a grain, a missing column, a past event) stays blank.
- The date changes only when a builder reports the row checked (`checked: P2 holds`).
- Read it before your work. Before adding a row, check whether one already covers the subject: rewrite it, never add a second.
- Contradicted or no longer true (`checked: P2 no longer holds: ...`): rewrite the row in place (a dated row's Checked becomes today). Nothing true replaces it: delete it.
- ID: `P1`, `P2`, ...; never reused or renumbered. Plan item: the goal; the whole project: `All`.
- Source: the file and column it was seen in; a script file and its command (a rerun project's with `<period>`); a document's name and date; or who said it, when, and "not checked against data". No source, no row.
- The index refresh prints a volume warning: tell the user in that reply, then merge or cut rows.

## Everything else

- **Small changes record nothing**: a reworded bullet, a label, an added column, a layout change, a later script tweak. Write only when a change alters what an output means (a Choice, such as a threshold behind a new column).
- A change that makes a map row wrong (a total row added, a new grain): correct only that row, and any Choice whose wording names the old grain. No History line.
- A table or script the user had replaced: it is removed, and its map row dropped if it had one. Say so.
- **History:** the plan's `## History` gets one line of a few words per change to goals or deliverables. Never a paragraph; nothing else.
- **Source note on a page** (report, deck, dashboard, summary): one line: what data, what period, what was left out. "Comes from claims data, January to December 2026; denied claims left out." One per table or set of figures, never one per cell or figure.
- No P ids, script names or file paths on any page.
- A rerun, corrected data or a changed setting: the outputs are rebuilt and show the new figures. Tell the user which headline figures moved, old to new. Record nothing.

## Notes

`## Notes` in `plan.md`, last. Only two things put a line there:

- The user says "note that".
- An analysis ends with nothing built that shows its answer.

```markdown
## Notes
- 2026-11-16: May 2026 paid claims were $6.22M, 3.9 times a normal month, by paid date (`python analytics/run.py`).
```

- One sentence, at most three figures, its period and basis, then where it comes from: a script's command, a file and column, or who said it.
- Already there: say so, add nothing.
- No numbering, no cross-references, never one per group or metric.
- A line later data proves wrong: rewrite it or delete it, and tell the user.
- A project that still has a `results.md` from before: leave it where it is; nothing is added to it.
