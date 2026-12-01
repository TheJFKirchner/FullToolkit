# Generated commentary

Only for text across many filter values or on every refresh. "Cost was $X, up Y%" belongs in the section's `note`. Run in the dashboard folder.

1. `npm run tables -- --sections s2_paid_by_month,s3_provider_table --by line_of_business`: summary tables per scenario (each value, plus all) to `Data/.tables/`; prints the path.
2. The dashboard-commentary skill with that path writes `commentary.json`: `{ "id": "C1", "filters": { "line_of_business": "Medicare" }, "commentary": ["..."], "source": "...", "generated": "2026-11-29T14:05" }`.
3. Show it: `commentary: 'C1'` in the section's `meta`. The page shows the item matching the filters, else nothing.

- Hand edits go into `commentary.json`; leave `generated` alone.
- check warns on an unknown id, a filter column that is not a filter's, a bad `generated`.
- After each refresh: steps 1 and 2 again, then `npm run check` and one `npm run shot -- <tab>`.
- Add "Commentary: C1 on <section>" to the project map's `dashboard/` row.
