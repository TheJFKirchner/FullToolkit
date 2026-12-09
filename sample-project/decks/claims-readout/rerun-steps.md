# Rerun steps: Claims readout deck

- Supply: a replacement `inputs/claims.csv` (same name, same columns), from the project folder.
- Settings: none; no version line in `slides/page-map.json`.
- First: [project rerun steps](../../rerun-steps.md), then the [report rerun steps](../../reports/claims-review/rerun-steps.md). The deck reads `data/paid_by_month.csv` and the report's paid-by-type table.

1. Build the deck: `node ../../../.claude/skills/presentation/scripts/deck.js build decks/claims-readout`, from `sample-project`. Writes `presentation.html`. Check: no problems listed.
2. Read the words around each placeholder; fix a typed figure with the placeholder build prints.
3. Check the slides: `node ../../../.claude/skills/presentation/scripts/deck.js check decks/claims-readout`, from `sample-project`. Check: it exits clean.

- Updates: every chart, table and figure on the slides.
- Stays: the commentary words in `slides/commentary/commentary.json`, written by hand; `slides/commentary/shell.json`.
