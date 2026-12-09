# An offline report file

Goes with `dashboard-basics.md`. One HTML file of chosen tabs: no server, no internet.

- `reports/<name>.json`:
  ```json
  { "title": "Claims: paid by month and claim type",
    "tabs": ["overview", "detail"],
    "filters": { "claim_type": {}, "status": { "value": "paid", "locked": true } } }
  ```
  - `tabs` or `sections`: what to include.
  - `filters`: `{}` = selectable, every value; `"options": [...]` = these values; `"value"` + `"locked": true` = fixed. Not listed: left at All, not shown. No `filters` key: every dropdown selectable.
  - A slow filter: `"as_of": { "value": "2026-08" }` picks the saved copy the file is made from. Not listed: the copy the page opens on. One value per file, never selectable. The file holds that version's commentary.
- `python run.py export <name>` writes `exports/<name>.html`.
- Only dropdown filters stay selectable; other kinds are locked or left out, and the command says so.
- More than 200 filter combinations: it stops and names the filters to drop.
- Look at it: `python run.py shot --file exports/<name>.html`.
