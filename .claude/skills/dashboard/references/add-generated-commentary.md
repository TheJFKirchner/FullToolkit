# Commentary that follows the filters

Only for text across many filter values or on every refresh. "Cost was $X, up Y%" belongs in the section's `note`.

- What it is, its files and how it is regenerated: the `commentary` skill, `references/dashboards.md`.
- Show it: `commentary: 'C1'` in the section's `meta` (plain form: `"commentary": "C1"` in its `settings.json`). The page shows the item matching the filters, else nothing.
- Hand edits go into `commentary.json`; leave `generated` alone.
- check: an id with no item is an error. It warns on a filter column that is not a filter's, and a bad `generated`.
- After each regenerate: `npm run check` and one `npm run shot -- <tab>`.
