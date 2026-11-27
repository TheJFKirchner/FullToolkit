# Output: brief

For one request. Shown in the conversation for the user to confirm; not saved as a file. Each row of its table becomes one sub-agent's instructions.

```markdown
## Brief: <the request, in a few words>

- Goal: <what we want, one or two sentences>
- For: <who uses it>. Done when: <how we know it worked>
- Reads: <data and files, by path>
- Wiki: <the `braincite.md` entries that bear on it, or none>
- Metrics: <analysis only: each measure or method the answers rest on, with its wiki page, or "no page: <the definition to be used>">
- Choices: <what the interview settled: periods, thresholds, assumptions; Open: <question>>
- Out of scope: <what this does not do>
- Answers wanted: <analysis only: one short name per figure the goals need, across every cut the Choices name>

| # | Item | Builder | Edits | Outputs to | Done when |
| --- | --- | --- | --- | --- | --- |
| 1 | Monthly paid-claims script | `builder-sonnet` | `analytics/monthly.py` | `exports/` | `python analytics/monthly.py` runs and writes `exports/monthly.xlsx` with one row per month; every answer wanted is in its results block |
| 2 | Rename the export's columns to the plan's wording | `builder-haiku` | `analytics/monthly.py` | `exports/` | The export's header row matches the list in Choices |

- Order: 1, then 2.
```

## Rules

- **One item = one thing a sub-agent can finish alone.** Split by purpose, not by step.
- **Builder, by how hard the item is:**
  - `builder-haiku`: the answer is known and only needs doing. A rename, a reformat, the same edit across files, a one-line fix, "run this and report the figures".
  - `builder-sonnet`: it needs judgement across several steps. A new script, a data asset, a report or dashboard section.
  - Unsure: `builder-sonnet`.
- **Edits:** the one file or folder the item may change. **Outputs to:** the folder what it runs writes into (`exports/` for files handed to people, `data/` for tables something else reads); `-` when it writes nothing. A folder named in either that does not exist yet is the builder's to create. Two items never edit the same file; if they would, make them one item or give an order.
- **Answers wanted:** the goals crossed with the cuts. Each goal's figure, for every population and every "with and without" the Choices name, plus the counts behind them (how many, in which group, in each period). Give each a short name (`trend_east_no_hcc`, `hcc_count_west_current`); the script prints it under that name and footnotes and findings cite it. A cut the Choices name with no answer listed is a gap in the brief. A group the Choices single out is a population with its own answers: a new division, an excluded block, a group shown separately. Also each count an interview lookup found that is worth recording: the kept script prints it as one more metric (`grill.md`).
- **Metrics:** every measure and method the Answers wanted rest on, each with its page from `braincite.md`. One that `braincite.md` does not cover: run `brain-cite` for it before showing the brief. No page: write `no page` and the definition to be used; the user confirms it with the brief.
- **Done when:** something the builder can run or check and report back, never "looks right".
- **Order:** items that share nothing run together; say which wait on which.
- A report, dashboard or deck item also names its skill and the reference pages the builder needs.
- A report, dashboard or deck built from a project script: its Edits cell also names that script, "add only". The builder may add a function that writes a table in the shape a chart needs; it may not change the analysis. No lookups beforehand about what shape a chart needs: the builder that needs the shape adds it.
- **What a report, deck or dashboard draws on.** Any mix of these; ask which when the request does not say:

  | Draws on | Taken from | Rule |
  | --- | --- | --- |
  | Figures | The project's script: its results block, or a table it writes to `data/` | The footnote cites the script and metric or table. No finding needed. A report its script rebuilds can sit in the same brief as the script, its row after the script's |
  | Results | `results.md`; a rerun project: this version's `versions/<period>/results.md` | A claim made in words cites its finding (`finding 12`; another version's: `2027-01 finding 12`). Its row waits until that finding is recorded |
  | What holds true | `project-log.md`: definitions, data basis, causes that hold across versions | A claim made in words cites its ID (`P3`) |
  | The plan | `plan.md`: goals, choices, scope, open questions | In the plan's words. A goal with no result yet is shown as planned, never as a result |
  | What was done | The map, `index.md` (each script's first line), the plan's Choices | Steps taken, data used, checks made. A step with no file or line behind it is left out |
  | A file handed over | The file itself, in `inputs/` or where it sits | No project, plan or logs needed: a brief is enough. Figures are filled from the file by the skill; the footnote names the file |

  - A new version compares with, at most, the latest earlier `results.md`. Never every past version.
  - A figure with no script, table or named source is not used. Words about the plan or the work need a file behind them, not a figure.
  - **Worked out or not.** A sum, count or average by one column: the report, deck or dashboard does it itself. Anything else (a ratio, growth against another period, two files joined): analysis first, its own row with a script, and the output reads that script's table.
  - **No project** (a file handed over, nothing else):
    - The output goes in the folder the session is open in, under the usual name (`reports/`, `decks/`), or where the user says. The file stays where it is.
    - No map, no `index.md`, no `project-log.md` or `results.md`, no `braincite.md` file. Columns come from the user's words or one data lookup, given the file's folder.
    - No findings or project log: a worked-out figure cites its script and results name, as above.
    - It grows into ongoing work (a second output, a rerun, a script): offer a project plan then.
- A report, dashboard or deck gets its own brief, or rows in its script's brief when the script rebuilds it, in this order:
  1. Load its skill.
  2. **Storyline.** Show the user who it is for, the one message, and the sections: each with its purpose, how many slides or visuals, and under it each one's purpose and what it draws on (a script's metric or table, a finding number or project log ID, a part of the plan, a step of the work, a file). No chart types yet. Wait for their yes.
  3. **Designer.** Send `graphic-designer` the agreed storyline and the data fields on hand.
  4. **Visuals.** Show the user one line per slide or visual with the suggested library item, then every "We do not have" line the designer returned, each with its closest stand-in. Always show them, even when the library items look good enough. The user picks per line: the stand-in, or a new visual. Wait for their answer.
  5. A dashboard: its plan (`dashboard-plan.md`), shown with the brief.
  6. The brief, on their yes.
- **A new visual** the user picked: its row says "new visual" and names the skill's make-your-own page (`make-your-own-slide.md`, `make-your-own-section.md`) beside the usual pages. After the build, show it to the user and ask once: save it to the library? Yes: `design-librarian`.
- **A deck of more than 10 slides** is split so workers can add slides side by side:
  - One row makes the empty deck first.
  - One row for every slide that needs a table from the script (the chart slides); that row alone edits the script, add only.
  - The other slides in one or more rows, grouped by storyline section.
  - Each row names the slide numbers it owns and adds each slide with `--at <number>`: no other file is renumbered and the deck is not rebuilt. It edits only its own slide files and takes no picture.
  - One last row, after them all, builds the deck, runs its check and takes the one picture.
- **Changes to several slides of an existing deck:** rows by storyline section, each naming the slide files it owns and told `--no-build` (`change-a-slide.md`); one last row builds, checks and takes the one picture. Changes to one or two slides: one row, which builds.
- **A rerun project handing out a period's outputs:** one last row, `builder-haiku`, after the rows that make them, copies each file handed out (the report page, the deck, Excel exports) into `versions/<period>/` as `<name>-<period>.<ext>`. Working copies stay where they are and are rebuilt in place next period. The same version rerun (`Rerun on <data>:`, `Rerun with <change>:`) overwrites that version's copies.
- **A new period** (or new inputs, or one changed Choice; `SKILL.md`): the period or change stated above the table. A changed Choice: first the row that changes the script. Then one row per step of the map's Refresh order, in that order. A rerun project ends with the copy row.
- A follow-up: one row, with the choices you took stated above the table.
- Inside a project, a request that changes the goals or the deliverables also updates `plan.md` (`project-plan.md`, "Later").
