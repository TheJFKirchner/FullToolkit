# Convert an npm-form dashboard

Goes with `dashboard-basics.md`. An npm-form dashboard has `Src/` and `package.json`.

- From a plain dashboard's folder, or the skill's `starter-plain/`: `python run.py convert <npm dashboard folder> <new folder>`.
- It writes a new folder; the old one is never changed.
- It prints what converted cleanly and what needs a hand. `python run.py check` in the new folder then names each `# MANUAL:` left.
- Usually by hand: a section whose numbers came from a hand-written function; a table prepared by a script.
- Then give each section its note, and tell the main conversation the sections that have no purpose line.
