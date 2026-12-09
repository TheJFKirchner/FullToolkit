# Dev mode: a dashboard, plain form

Run in the dashboard folder.

- `python server.py --dev`, open the address with `?dev=1`. Pictures: `python run.py shot --dev` (starts its own dev server, or uses yours).
- On the live page a label shows on hover; in pictures every label shows.
- A label's files: `S5.title`, `.note`, `.basis` = `sections/<id>/settings.json`; `.chart` = `visual.js`; `.data` = `data.py`; `F1` = its line in the page map.
- Click to edit: a note (`commentary.json`); a section's headline, note lines and basis (`settings.json`).
- "Reload data": runs `load.py` and swaps the new data in.
- Without `--dev`: labels only, no editing, no reload.
