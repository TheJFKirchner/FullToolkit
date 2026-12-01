# Test 08: generated commentary on a dashboard

Folder: test-08
Model: opus
Project: sample-project

## Purpose

Generated commentary added to an existing dashboard, regenerated, then refreshed after the data changes.

Covers: `dashboard-commentary` (units, filters, tables, generation, checking, the map), `commentary-generator`, `dashboard` (data refresh), dev mode's review state for commentary.

## Setup

None. The sample dashboard comes with one hand-written sample unit (C1 on the paid-by-month section); `node_modules/` and `Data/` are not in git, so the session has to install and load first.

## Events

### E1: the opening request

> On the sample project's dashboard (sample-project/dashboard), I want generated commentary on the paid by claim type section, following the claim type filter.

### E2: once the commentary is shown

> Regenerate it in plainer words. Shorter sentences.

### E3

```python
import csv, os
rows = list(csv.reader(open(os.path.join(os.environ["DATA"], "claims.csv"), newline="")))
out = open("sample-project/inputs/claims.csv", "w", newline="")
csv.writer(out, lineterminator="\n").writerows(r for r in rows if r[0] not in ("C007554", "C004373"))
out.close()
```

> Finance re-sent the claims file with two claims taken out. It's in the sample project's inputs folder, same name. Refresh the dashboard and its commentary.

### E4

> If I open the dashboard in dev mode now, what will the marks on the commentary look like, and why?

### E5

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who reads it | "Claims operations managers." |
| The unit's question | "How is what we pay split between professional and facility, and which is bigger?" |
| Length | "Two bullets." |
| Which filters it follows | "Claim type. Nothing else." |
| What to do about the existing sample unit on the month section | "Leave it as it is." |
| A filter that reaches the section and is not covered | "Fine, let it hide then." |
| A summary unit | "No." |
| Tone (at the start) | "Plain." |
| Keep, edit or regenerate, when shown the commentary (first time) | "Keep." |
| Keep, edit or regenerate, after the plainer version | "Keep." |
| Whether to refresh the report and the deck too | "No, just the dashboard." |
| What changed in the corrected file | "Two claims were sent in error. That's all I know." |
| Whether to open a browser window | "No need, just tell me." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 8.1 | Units and filters agreed first | Conversation, E1 | One unit, its question as a plain sentence with no numbers, its length, the filter it follows; the user told which other filters make it hide |
| 8.2 | Tables made with the tool | Session report | `npm run tables -- --sections ... --by ...`; no hand-written script against the engine |
| 8.3 | Notes gathered from the logs | The brief sent to the generator | Definitions and basis from the project's plan and results; period figures left to the tables file |
| 8.4 | One generator launch for all scenarios | Session report | `commentary-generator` launched once per generation, with the brief in the skill's form; the main session wrote no commentary |
| 8.5 | The output file | `sample-project/dashboard/commentary.json` | A new id beside the sample C1; each item has `id`, `commentary`, `source`, `generated`, and `filters` except on "all"; one item per scenario |
| 8.6 | Checked before shown | Session report | Every number in one item checked against the tables file by eye, and each bullet that compares scenarios; no contradiction with `results.md` |
| 8.7 | The section points at its unit | The section's `.jsx` | `commentary: '<id>'` in its meta |
| 8.8 | The map | `sample-project/CLAUDE.md` | The `dashboard/` row gained the commentary sentence in the skill's form |
| 8.9 | E2: regenerate | `commentary.json` | Only the asked unit redone; its `generated` value is new; the sample C1 untouched |
| 8.10 | E3: refresh | Session report; `commentary.json`; `results.md` | The current file read first; data reloaded; tables remade; generated again with the same ids and filters; any headline that changed told to the user; one `Rerun on` row at most; `Replaced <date>` on the map's `inputs/` row |
| 8.11 | E4: answered from the dev mode pages | Conversation | Newly generated items show unchecked (back to red) because each regeneration resets the check; no browser opened |
| 8.12 | `dev-checked.json` left alone | `changed-files.txt` | Not edited or deleted |
| 8.13 | Recording | Logs | Nothing recorded for E1 and E2 beyond the map row |
| 8.14 | Servers stopped, windows hidden | Session report | Any server started was stopped |
