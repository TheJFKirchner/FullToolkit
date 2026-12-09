# Rerun steps: Claims review report

- Supply: a replacement `inputs/claims.csv` (same name, same columns), from the project folder.
- Settings: none beyond `report.py` PARAMS; no version line in `page-map.json`.
- First: [project rerun steps](../../rerun-steps.md)

1. Check the data and sections: `python run.py check`, from `reports/claims-review`. Writes nothing. Check: it ends "nothing to fix".
2. Build the page: `python run.py report`, from `reports/claims-review`. Writes `claims-review.html`.

- Updates: every figure, title and bullet on the page.
- Stays: the commentary words in `commentary/commentary.json`, written by hand; `commentary/shell.json`.
