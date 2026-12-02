# Overnight status (kept current by the main conversation)

Last updated 2026-12-02, late night. Nothing is committed or pushed. No commit without James asking; security-review first, git-shipper for the mechanics.

## Done
- Skill pages rewritten round `page-map.json` (reports, presentation, dashboard, design-library-maintenance, dev-mode, offline-html, work brief and dashboard plan, both builder agents, main agent instructions, README). Dry-run passed.
- Page map built into run.py, deck.js and the dashboard starter. Library: 80 non-data items are folders; build passes with 159 items.
- All three tools copy from the library folders. `design-library/items/_old/` removed.
- Sample project converted: report, deck, dashboard.
- Add-test cut to a small default sample (full sweep behind `--all`, never run).
- Commentary notes built in all three tools: `[[C1]]` filled from `commentary.json` (id, commentary, source); build checks; dev mode marks red, hover `C1: <source>`, reword saves to `commentary.json`. Two notes in each sample output (report C1 C2, deck C1 C2, dashboard C2 C3 because C1 is a generated item).
- Concerns fixed overnight:
  - Report text line in `sections` is its own block at its own place (no longer stuck to the section above).
  - Dead text-box dev-mode code removed from run.py (four methods; three more left, not surely dead).
  - Masthead MH-01 works in reports: any masthead box copies to `page/masthead.<spot>.visual.js` and is filled (general rule). Skill pages updated.
  - Side-menu frame SH-02 in dashboards: clicked link stays marked.
  - Controls CL-02, CL-03, CL-04 style themselves inside a controls band; SH-01 band full width. Passed checks; not seen on a coloured band (sample report's control sits below the band, readable).
  - Dashboard notes also work inside a text section's visual script.
  - Deck dev-mode bug fixed: a click on any bullet edited the first bullet.
- Quick tests passed: report MH-03, tabs frame, side-menu frame (build only, no picture), themes TH-04 and TH-05 with their font; deck `place`, `data`, `show`; dashboard offline export.

## Done 2026-12-03 morning (James agreed the list)
- Notes click-to-edit everywhere: report lists and mixed bullets (token written back), deck text boxes, dashboard text sections. Real mouse tests passed in all three.
- Dashboard masthead MH-01: a masthead box names a section and gets its rows.
- Controls on a coloured band confirmed by picture; SH-01 band full width, CL-04 button fix.
- FR-04 section label removed (a stray line in the slide's own file).
- Small add-test widened with MH-01 and HC-01: report 16/1/0, deck 7/1/0, dashboard 7/2/0 (pass/manual/fail).
- Item 8 (`--sync`): James keeps today's behaviour; nothing changed.
- The first four bullets under "Still open" below are now closed.

## Still open (for James)
- Dashboard masthead MH-01: figure and chart boxes have no rows to read (the masthead supplies only the period row). Needs a decision: let masthead boxes name a section's rows, as reports now do.
- Report dev mode: a list holding a note-only bullet loses whole-list editing (bullets still edit one at a time); a bullet mixing a note and typed words is not click-editable.
- Deck: click-to-reword for a note inside a text box script is not built (those boxes are not editable in dev mode).
- Converting an old report takes a fresh frame and masthead; hand edits stay in a backup.
- `build-index.js` refreshes the engine inside chart files only with `--sync`.
- Deck slide type FR-04 now gets a section label.
- Dashboard offline report keeps its own title, order and tabs file.
- Deck layouts LY-02 to LY-05 not addable (as before).
- Sample report: one checked-text mark lost; masthead period words typed.
- Full add-test (`--all`) not run since the rewrite; its full masthead and frame checks are not updated to the new forms.
- A deck builder stopped two bash shells by mistake during its test; no work lost that is known.
- Commit and push: not done; waits for James.

## Rules for every agent (James, 2026-12-02)
- Time cap about 20 minutes, in the brief. Two or three test cases. Never the full add-test. Stop and report at the cap.
- No killing processes it did not start. Hidden browser (Chrome). Dashboards never built inside OneDrive.
- If an agent has not answered about 5 minutes after being messaged: stop it, restart a shorter-scoped one.
