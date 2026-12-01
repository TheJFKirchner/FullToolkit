# Recording: the full rules

The main instructions hold the everyday rules. Read this for: a rerun, corrected data, a changed setting, an overturned rule, a contradicted or repeated finding, "note that", a volume warning.

## Choices

- A Choice is a pick between real alternatives where picking differently would change a figure someone reads. "Medical claims only" is the project's Scope, not a Choice.
- No count and no limit. Never join unrelated rules into one line to shorten the list.
- The team's standard method is one line naming its wiki pages, not one line per rule it contains.
- A rule given with no reason: `- <rule> (<who>, <date>)`. Never invent a because.
- What the user tells you is taken as true unless data later contradicts it. Never set out to test it; when a later result contradicts it, say so then.
- A rule that limits what may be shown: when a cut would reveal it indirectly (a group of one, the gap between two figures shown), say so to the user before it is built.
- Form: `- <choice>, because <reason>`, citing the project log row it rests on: `- count each claim's latest version, because claims repeat per adjustment (P1)`.
- A rule the user set: `(<their name>, <date>)`, else `(the requester, <date>)`. A relayed rule: `(<name>, <date>)`; no name: ask once, else `(who: not given)`.
- A quick-check number is kept only inside the reason of the Choice it explains: `- report on product X only, because it is 70% of claims (quick check, November 2026)`. No list of checked numbers.
- A threshold or filter is a Choice only when it ends up in something kept: a column of a saved table, a figure in a hand-out. One line each, rewritten in place, never a second. Values tried along the way: nothing.
- Not a Choice: what a page or table shows, or its layout (which months, which rows, an order).
- A rule overturned from a period on, data unchanged: only the Choice changes, as two short lines:
  - `- since 2026-09: reversals shown as negative, because finance requires it (Priya Shah, 2026-11-26)`
  - `- until 2026-08: reversals left out`
  - The project log row stays.

## Project log and results log

No approval asked. **Volume is the sign of failure**: write only what leads to a takeaway, a material result or a usable asset, never a copy of a script's output.

- **Proportion check**, before writing to a log: what is recorded against the size of the ask. A simple ask leaves a handful of rows. A row per group, metric or combination is the failure: merge into the one or two takeaways the table supports, or record none. Twenty takeaways from a forty-row table missed the point. Not a cap; a larger project earns more. Choices too.
- Wherever the index refresh prints a volume warning (project log or a results log; Choices are not counted): tell the user in that reply, then merge or cut project log rows. Results rows are append-only: stop adding.
- **Small changes record nothing**: a reworded bullet, a label, an added column, a layout change, a later script tweak. Write only when a change gives a takeaway or changes what an output means (a Choice, such as a threshold behind a new column).
- A change that makes a map row wrong (a total row added, a new grain): correct only that row, and any Choice whose wording names the old grain. No History line, and no results row unless a noted finding changes.
- A table or script the user had replaced: it is removed and its map row dropped. Say so.
- **History:** the plan's `## History` gets one line of a few words per change to goals or deliverables. Never a paragraph; nothing else.
- **Source note on a page** (report, deck, dashboard, summary): one line: what data, what period, what was left out. "Comes from claims data, January to December 2026; denied claims left out." One per table or set of figures, never one per cell or figure.
- No finding numbers, P ids, script names or file paths on any page. The logs keep their Source cells.
- Each log file appears with its first row (title, header, row), then gets its map line (`work`'s `outputs/project-plan.md`, "Map").

### Project log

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
- Contradicted or no longer true: rewrite the row in place (a dated row's Checked becomes today). Nothing true replaces it: delete it.
- ID: `P1`, `P2`, ...; never reused or renumbered. Plan item: the goal; the whole project: `All`.
- Source: as for a results row; a rerun project's command with `<period>`. No source, no row.

### Results log

`results.md`: one version's takeaways. `Rerun: no`: beside the plan, `# Results`. `Rerun: yes`: `versions/<period>/results.md`, `# Results: <period>`, numbered from 1. `Rerun: in place`: none by default (a "note that" starts one beside the plan); figures stay in the script's results block. A rebuild adds no row, even when a results log exists, unless it contradicts a noted finding (`Checks finding N:`).

```markdown
| # | Finding | Plan item | Source | As of | Added |
| --- | --- | --- | --- | --- | --- |
| 1 | May 2026 paid claims were $6.22M, 3.9 times a normal month (months are when claims were paid). | Goal 1 | `reports/may-rise/run.py`: `python run.py s1_monthly` | Claims paid to Jun 2026 | 2026-11-16 |
```

| Part | Rule |
| --- | --- |
| Finding | One takeaway sentence with at most three figures (the headline, what it is against, one qualifier), its period, basis and any caveat ("Ohio's average claim is twice Texas's ($4.1K, $2.0K)"). A figure that depends on a setting names it ("fell 1.0% with the threshold at 100,000"). A set of figures is pointed at, never listed ("the average cost per state is in `exports/state-costs.xlsx`"). Two unrelated points: two rows |
| Plan item | The goal it bears on. None or unsure: leave it out, say so in one line |
| Source | Computed: script file and command (a rerun project's with `--period 2026-09`); no metric names. Seen in the file itself: file and column. Document: name and date. Person: who, role, who relayed it, date, where, and "not checked against data" |
| As of | The data's window or cut-off. Blank when not data-dependent |
| Added | Today |

- A row only when it answers a plan goal or would change what someone says or does.
- "Note that" from the user: always a row. Already listed: tell the user its number, add nothing.
- A version whose deliverable is a table of figures: one headline row (the figure the hand-out leads with, with its basis), then only what differs or changed. Never the table's cells.
- No source, no row. Nothing from memory.
- Append only; numbers continue. An old row is never edited, except a `See M` note in its Source.
- New data supports, narrows or contradicts row N of this version: add a row starting `Checks finding N:`, add `See M.` to row N, tell the user in one line.
- An earlier version, once delivered, is never touched, bar the conversion in `work`'s `outputs/project-plan.md`, "Later". A changed figure for an earlier period: `Checks <period> finding N:` in the current version. A comparison with the period before is not a Checks row.
- Same version rerun on new or corrected data: one row `Rerun on <data>:`, new As of: which findings hold and which not, at most two figures, each old to new. Every earlier row holding a figure it changed gets `See M.`; one wholly replaced, `See M (superseded).`
- A setting changed while exploring (a threshold, a filter): one row `Rerun with <change>:` giving the figure under the new setting beside the old ("fell 4.0% at 150,000; 1.0% at 100,000"). An earlier row that names its setting stays true and is left alone; one that does not gets `See M.`
- Cited in the logs and Choices as `finding 12`; another version's as `2027-01 finding 12`.
- Takeaways on a page come from the results log. One whose As of is older than the current data: rerun the source, or give the date.

