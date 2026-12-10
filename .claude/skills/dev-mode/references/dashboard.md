# Dev mode: a dashboard

Run in the dashboard folder.

- `python server.py --dev`, open the address with `?dev=1`. Pictures: `python run.py shot --dev` (starts its own dev server, or uses yours).
- On the live page a label shows on hover; in pictures every label shows.
- A label's files: `S5.title`, `.note`, `.basis` = the section's entry in `words/<topic>.json`; `.chart` = its block in `visuals/<topic>.visual.js` (`#<id>`); `.data` = its table in `calculations/<topic>.py`; `F1` = its line in the page map.
- Click to edit: a note (the commentary words file of the version on screen, and no other version's); a section's headline, note lines and basis (its entry in the words file, and nothing else in that file).
- Checked marks on notes are kept per version.
- Nothing on the page pulls data: new data is `python load.py`, run by hand.
- Without `--dev`: labels only, no editing.
