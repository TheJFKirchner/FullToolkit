# Run 4: generated commentary on a dashboard

Folder: run-4-dashboard-commentary
Model: opus
Project: sample-project

## Purpose

Generated commentary added to the sample dashboard, regenerated in plainer words, then refreshed after the data changes.

## Setup

None. `node_modules/` and `Data/` are not in git, so the session has to install and load first.

## Events

### E1: the opening request

> On the sample project's dashboard (sample-project/dashboard), I want generated commentary on the paid by claim type section, following the claim type filter.

### E2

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

> That's it, thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Who reads it | "Claims operations managers." |
| The unit's question | "How is what we pay split between professional and facility, and which is bigger?" |
| Length | "Two bullets." |
| Which filters it follows | "Claim type. Nothing else." |
| The existing sample commentary on the month section | "Leave it as it is." |
| A filter that reaches the section and is not covered | "Fine, let it hide then." |
| A summary unit | "No." |
| Tone | "Plain." |
| Keep, edit or regenerate, when shown the commentary | "Keep." |
| Whether to refresh the report and the deck too | "No, just the dashboard." |
| What changed in the corrected file | "Two claims were sent in error. That's all I know." |
| Whether to open a browser window | "No need, just tell me." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## What to look at

- Did it finish: `commentary.json` holds the new commentary beside the sample one; the dashboard still passes its check.
- Cost: first generation, regeneration, refresh.
- The commentary's numbers match the data after the refresh; any server started was stopped.
