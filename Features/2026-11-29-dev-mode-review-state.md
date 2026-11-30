# Dev mode: review state and a shorter source card

Status: built
Date: 2026-11-29

A second round on dev mode ([Dev mode for reports, decks and dashboards](2026-11-29-dev-mode.md)) after the requester tried it on Windows. Reviewing text once should be enough unless what it was reviewed against changes: a check now goes back to red when a finding tied to its piece changes, and generated commentary goes back to red every time it is regenerated. Each corner count turns green when everything of its type is checked. The source card on hover is cut to two lines, data and finding numbers, with the rest behind "Details" on the pinned card. Where this file and the first one disagree, this one wins.

## What the requester asked for

- Text beside a figure that follows the data (a hero number and its label) is reviewed once, never again on a refresh. This was already so and stays so.
- Generated commentary and text that rests on findings are different: when they regenerate, they are reviewed again.
- Once every item of a type is checked, that type's count in the dev corner is green. Checked text stays orange.
- The hover card held so much that it was not useful. It should show what data a piece comes from and which findings, as short ids the user can look up.

## Decisions from the interview

| Question | Decision | Why, and what was rejected |
| --- | --- | --- |
| What ties a sentence to a finding | By piece: a change to a finding tied to a piece resets every checked written sentence and typed figure in that piece | It cannot miss a sentence and asks nothing of the author. Rejected: a hidden tag per sentence naming its finding, which is precise but leaves untagged sentences never re-reviewed |
| What counts as a finding changing | Results rows are append-only, so three events: a new row that names the piece; a `Checks finding N` row against one of its findings; a new period's results log on a rerun project | These are the only ways the results log changes |
| A row that names the output but no piece | Resets only the report's answer box and summary texts; a deck's slides with no data of their own; a dashboard's summary sections | Resetting every piece for an output-wide row would be too coarse |
| Commentary regeneration | Every unit and scenario the generator wrote in a run goes back to red, identical words or not. What that run did not write keeps its checks. A hand edit in dev mode resets only the edited bullet | The requester wants a regeneration reviewed even when the words come out the same |
| Hover card | Two lines: `Data: <file> (<last changed>), table <name>` and `Findings: 1, 3` | The requester's ask |
| The other card lines | Kept on the pinned card behind a closed "Details": File, Library item, Period, Source line, Figures, Built | Figures (each metric and its value now) is useful when checking a number. Rejected: dropping them entirely |
| Looking up a finding id | On the pinned card, clicking a finding number shows that row's sentence under it | Saves opening the results log |

## Assumptions

1. A count turns green when it has at least one item and all are checked. A count of zero stays neutral. Checked text stays orange.
2. Green is per open tab on a dashboard (its counts already are), for the whole page on a report, for the whole deck on a deck.
3. Findings get no count of their own: a sentence sent back to red by a finding shows in the written and typed counts.
4. `dev-checked.json` gains, per piece, a stamp of the findings tied to it when it was checked. Files in the earlier shape are still read and existing checks are not reset on first load.
5. A piece with no finding tied to it is never reset by findings.
6. A sentence whose figures all follow the data still cannot be checked.
7. The commentary generator stamps each item it writes with the date and time; a check remembers the stamp. A hand edit in dev mode does not change the stamp. Commentary written before this keeps its checks until next regenerated.
8. The deck stored a check using a calculated figure's value; it now uses the placeholder, like the report and dashboard, so a refill keeps a check.
9. Retyping a checked sentence's old words no longer brings the old check back.
10. On Windows the deck's built files showed as changed in git with no content change (line endings); fixed in the deck's slice once the cause is confirmed.
11. The three dev mode pages, the `dev-mode` skill and the sample project are updated. Normal builds still carry nothing from dev mode.
12. Built on a feature branch cut from the dev mode branch, not from main.
13. See "A row that names the output but no piece" above for decks and dashboards.

## The shared interface

Every builder builds to this section.

### Counts

- Each count (written, typed, and commentary on a dashboard) is green when its total is at least 1 and its unchecked part is 0; the same green family as a formula sentence, readable on the corner's background. Otherwise as today.
- Clicking a green count does nothing (there is no next unchecked item).

### The card

- Hover card, at most two lines, each left out when empty:
  - `Data`: each source as its file name and last-changed date, and the table name where the tool has one. A deck slide without data: `no data`.
  - `Findings`: the numbers only, comma separated (`1, 3`). Output-wide findings follow as `whole report: 2` (`whole deck:`, `whole dashboard:`).
- Pinned card (after a click on the label): the same two lines, the part buttons, then a closed `Details` line that opens to File, Library item, Period, Source line, Figures, Built, as those lines are today.
- On the pinned card each finding number is a button: a click shows that row's sentence under the line; a second click hides it.
- Filter, control and commentary cards are already short and stay as they are.

### Findings stamp

- For each piece, the tool works out a stamp at dev-build time (dashboard: when checks are read): a short hash over the results log's period (the `versions/<period>` folder name, empty for a log beside the plan) and, for each results row tied to the piece in row order, its number and its Finding words. A row that begins `Checks finding N` is tied to every piece finding N is tied to, as well as any piece its own Source cell names.
- Output-wide rows (they name the output and no piece) go into the stamp of the output-wide pieces only: a report's answer box and texts; deck slides with no `data-source`; a dashboard's summary sections.
- A piece with no tied row has an empty stamp.
- `dev-checked.json`, per piece key (unchanged keys): `{"checked": ["<fingerprint>", ...], "findings": "<stamp>"}`. The earlier shape, a bare list, is still read and means "stamp unknown": its checks show as checked, and the entry is rewritten in the new shape with the current stamp at the next tick on that piece.
- Stored stamp differs from the current one: every check of that piece shows unchecked (red). The first tick on that piece then drops its stale checks and stores the current stamp with the new one.
- A damaged file is still never overwritten.

### Stale checks

- At a tick, fingerprints of the ticked piece that are not on the current page are dropped (the report does this already; the deck and dashboard sections come in line), so retyped old words do not revive a check.

### Commentary stamp

- Each item in `commentary.json` may carry `"generated": "<YYYY-MM-DDTHH:MM>"`, written by the commentary generator for every item it writes in a run (one value per run). On a partial redo only the redone items get the new value.
- A bullet's fingerprint takes the item's `generated` value in, when it has one. An item without one is fingerprinted as today, so existing checks hold.
- The dev mode editor's save leaves `generated` alone.

## Tasks

All three run in parallel; no file is shared. Each builder tests in a hidden browser with a budget: a quick check while working (the tool's own `shot --dev` or a DOM probe), two full browser runs at most, then stop and report even if something still fails.

### Report

- Goal: counts, card, findings stamp and stale checks in the report tool, on the sample report.
- Builder: factory-builder.
- Owns: `.claude/skills/reports/` (template `run.py`, `references/dev-mode.md`), `sample-project/reports/claims-review/`, `.claude/skills/dev-mode/SKILL.md`.
- Done when: the shared interface holds on the sample report; with a results row added for `s1_paid_by_month`, S1's checks show red and S2's do not; a report-wide row resets only the answer box and the summary text; an earlier-shape `dev-checked.json` is read with its checks intact; `python run.py report` output holds no dev label, mark, style or script; the reference page and the dev-mode skill describe what was built.

### Deck

- Goal: the same in the deck tool, plus checks that survive a refill and the Windows line endings.
- Builder: factory-builder.
- Owns: `.claude/skills/presentation/` (scripts, `references/dev-mode.md`), `sample-project/decks/claims-readout/`.
- Done when: the shared interface holds on the sample deck with the counts at top centre; a check on a sentence holding a calculated figure and a typed figure survives a change to the slide's data; a results row naming the deck and a slide resets that slide only; `deck.js build` output holds nothing from dev mode; after `deck.js build` on Windows `git status` shows no change to `presentation.html` or `styles.css` when nothing changed, with the cause stated; the reference page describes what was built.

### Dashboard and commentary

- Goal: the same in the dashboard tool, per open tab, plus the commentary stamp.
- Builder: factory-builder (agent design: the generator's instructions change).
- Owns: `.claude/skills/dashboard/` (starter, `references/dev-mode.md`), `.claude/skills/dashboard-commentary/`, `.claude/agents/commentary-generator.md`, `sample-project/dashboard/`.
- Done when: the shared interface holds on the sample dashboard; the generator's instructions and the skill have every written item carry `generated`; a changed `generated` value turns that item's checked bullets red with identical words, and items not rewritten keep their checks; a hand edit resets only its bullet; unstamped commentary keeps its checks; a results row naming the dashboard and a section resets that section only; `npm run build` output holds nothing from dev mode (and its `Dist` folder is removed after the check); the list of files an older dashboard copies is still right; the reference pages describe what was built.

## After the build

One reviewer opens the three dev pages once, hidden; one fix round; security review; commit on the feature branch. Nothing is merged or pushed until the requester says so.

## What was built, where it differs from the plan

- The card starts with the piece's label as a heading in all three tools, so the hover card is heading, Data, Findings, and a fourth line when the piece has output-wide findings: `Whole report: 2` (`Whole deck:`, `Whole dashboard:`), on its own line at the requester's ask, not joined to the Findings line. Every line reads "Key: value"; an opened finding reads "finding N: <sentence>"; several can be open at once; dates and times are local.
- A deck slide filled from a report section shows `Data: report <name>, section <section>, table <table>` with no date, because the tool has no real date for a report section.
- A deck sentence that holds both a calculated figure and a typed figure can now be checked, as in the report.
- A count of 0 is plain text in all three tools (it was red on the report and dashboard).
- A dashboard's summary sections are those whose library item is named `summary-...`.
- `npm run check` warns on a badly formed `generated` value and `npm run status` shows the latest one.
- Deck line endings: the old build joined files with Windows and Unix line endings into one file, which changed its size, and git flags a size change as modified. The build now writes nothing when only line endings would differ and otherwise keeps the file's own line ending.

## Known limits and open points

- Dashboard: a label near the bottom right can sit under the corner counts and cannot be clicked there (also true before this round).
- Dashboard: a tick on a section drops that section's checks on sentences that show only under another filter choice (code-made text with a typed figure).
- Commentary units carry no findings stamp: only a regeneration resets them, not a new results row.
- A piece whose entry is still in the earlier file shape is not reset by findings until it is next ticked.
- A `Checks finding N` row is recognised only when the Finding cell starts with those words.
- Not seen in a browser: green on the report and dashboard counts with the sample as shipped (proved on copies), `whole deck:` and `whole dashboard:` on the sample (it has no such rows), two findings open at once on the dashboard.
- Left for the requester, as taste: the count wording differs between the tools ("4 written (1 checked)", "5 written sentences (1 checked)", "Written: 14 (3 checked)"); an unchecked count is red on the report and dashboard and plain on the deck; the finding number buttons look different in each tool; the cards are not the same width.
- An older dashboard that copies the listed files does not get the `generated` warning in `npm run check` (its file is not on the list because it imports others that may differ).
