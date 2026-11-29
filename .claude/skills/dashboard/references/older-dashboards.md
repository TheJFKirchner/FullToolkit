# Work on a dashboard made before library items

How to tell: it has no `Tools/library.mjs` and no `Tools/show.mjs`; its sections draw with `ChartECharts` or
`KpiTile` and its `new-section` only knows `--chart bar|line|table|kpi`.

What still works as it is
- It keeps running on its own copy of the tools: `npm run dev`, `check`, `status`, `shot`, `pipeline`, reports.
- Its sections are edited the same way: their numbers in the `meta` (or the function in `Analysis/<tab>.py`),
  their drawing in the section file.

To add library items to it, copy these from this skill's `starter/` folder into the dashboard, then run
`npm run theme -- TH-01` (or the theme wanted):
  Src/Lib/fill.js, Src/Lib/host-runtime.js, Src/Lib/theme.js
  Src/host.css, Src/styles.css, Src/Components/Item.jsx
  the three `host` / `custom` import lines at the top of Src/App.jsx
  Tools/*.mjs
  Analysis/Shared/shapes.py, Analysis/Shared/registry.py, Analysis/Shared/tables.py, Analysis/Shared/cascade.py, Analysis/check.py
  the `theme` and `show` lines of package.json's "scripts"
Old sections keep working beside the new ones. Then use `add-a-section.md`.

A dashboard made before library frames
  How to tell: it has no `Src/Shell/` folder. It keeps its own header, tab bar and plain dropdowns, and runs and
  checks on its own tools. Adding library items to it (above) now also needs `Src/Filters/kinds.js`.
  To give it the library frame, copy from `starter/`:
    Src/App.jsx, Src/frame.css, Src/Filters/, Src/Lib/source.js
    Src/Components/Masthead.jsx, Shell.jsx, SectionFrame.jsx, Item.jsx
    Src/Controls/FilterBar.jsx, FilterControl.jsx
    Tools/frame.mjs, probe.mjs, project.mjs, new-section.mjs, status.mjs, Tools/controls/
    Analysis/Shared/tables.py, registry.py, cascade.py, Analysis/server.py, Analysis/precompute.py, Analysis/check.py
    the `masthead`, `shell`, `controls` and `probe` lines of package.json's "scripts"
  Then run `npm run masthead -- MH-04`, `npm run shell -- SH-03`, `npm run controls`; add `title`, `description`,
  `preparedBy`, `date` and `period` to the config; run `npm run check`. Hand edits to the copied files are replaced:
  tell the user before doing it.

A dashboard made before live headlines and text sections
  How to tell: it has no `Src/Lib/words.js`. It still runs and checks on its own tools. To bring it up to date,
  copy from `starter/` as above, plus: Src/Components/SectionFrame.jsx, SectionContext.js, Src/Lib/words.js,
  format.js, fill.js, Tools/cdp.mjs, shot.mjs, probe.mjs, wording.mjs, wording.json, registry.mjs,
  Analysis/Shared/scenarios.py, Analysis/check.py, and the `wording` and `library` lines of package.json's "scripts".
  Then `npm run library -- refresh` (fresh chart engine, styles and maps) and `npm run check`.
