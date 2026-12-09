# Rerun steps: Claims sample dashboard

- Supply: the new month (such as `2026-10`), and the new `claims.csv` saved over `../inputs/claims.csv`.
- Settings: "Data as of" (`as_of`), a slow filter and the version, in `page-map.json`: keep 3; its value is a month, and a copy keeps claim lines paid up to the end of that month (`prepare/claims.py`).
- First: the project's top-level steps, [../rerun-steps.md](../rerun-steps.md).

1. Stop `python server.py` if it is running (Windows will not replace a file in use).
2. Pull the new month: `python load.py --set as_of=<month>`, from `dashboard/`. Writes that month's saved copy, `data/copies/as_of=<month>/`; copies beyond the newest 3 months are deleted.
3. See the copy is saved and newest: `python run.py status`, then `python run.py check`. Check: `status` lists the new month first, marked as where the page starts.
4. Regenerate the commentary: done by the main conversation (the `commentary` skill, "A new version", for `<month>`). Writes `commentary/<month>.json` from `commentary/shell.json`.
5. Check the page for the new month: `python run.py shot --no-picture --set as_of=<month>`, from `dashboard/`. Check: it prints "page errors: none" and every section drew.

- Updates: a new saved copy in `data/copies/`; the new month's `commentary/<month>.json`.
- Stays: the other months' copies and commentary files (a copy dropped by "keep 3" leaves its commentary file), `commentary/shell.json`, the hand-written pieces (C2, C3) as they stand in each version's file.
