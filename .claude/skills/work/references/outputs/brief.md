# Output: brief

For one request. Shown in the conversation for the user to confirm; not saved as a file. Each row of its table becomes one sub-agent's instructions.

```markdown
## Brief: <the request, in a few words>

- Goal: <what we want, one or two sentences>
- For: <who uses it>. Done when: <how we know it worked>
- Reads: <data and files, by path>
- Wiki: <the `braincite.md` entries that bear on it, or none>
- Choices: <what the interview settled: periods, thresholds, assumptions; Open: <question>>
- Out of scope: <what this does not do>

| # | Item | Builder | Writes in | Done when |
| --- | --- | --- | --- | --- |
| 1 | Monthly paid-claims script | `builder-sonnet` | `analytics/` | `python analytics/monthly.py` runs and writes `exports/monthly.xlsx` with one row per month |
| 2 | Rename the export's columns to the plan's wording | `builder-haiku` | `analytics/monthly.py` | The export's header row matches the list in Choices |

- Order: 1, then 2.
```

## Rules

- **One item = one thing a sub-agent can finish alone.** Split by purpose, not by step.
- **Builder, by how hard the item is:**
  - `builder-haiku`: the answer is known and only needs doing. A rename, a reformat, the same edit across files, a one-line fix, "run this and report the figures".
  - `builder-sonnet`: it needs judgement across several steps. A new script, a data asset, a report or dashboard section.
  - Unsure: `builder-sonnet`.
- **Writes in:** the one folder or file the item may change. Two items never share a file; if they would, make them one item or give an order.
- **Done when:** something the builder can run or check and report back, never "looks right".
- **Order:** items that share nothing run together; say which wait on which.
- A report, dashboard or deck item also names its skill and the reference pages the builder needs.
- A report, dashboard or deck built from results gets its own brief once the results are in and recorded. In this order: load its skill; send `graphic-designer` the points to show, to get library ids; show the user what that skill asks them to sign off, with the ids (a deck's audience, message and slide list); then the brief, on their yes.
- A follow-up: one row, with the choices you took stated above the table.
- Inside a project, a request that changes the goals or the deliverables also updates `plan.md` (`project-plan.md`, "Later").
