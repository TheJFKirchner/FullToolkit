# Older dashboards

`npm run check` stops on any old form and names convert:

- No `page-map.json`; `tab:` in a section's `meta`; `place` in a filter's header
- `dashboard.config.json` holding `title`, `description`, `preparedBy`, `date`, `period`, `logo`, `masthead`, `shell`, `theme` or `filters`
- `Src/Shell/masthead.jsx`, `shell.jsx` (styling-only copies), `Src/Components/Masthead.jsx`
- `Themes/<id>/tokens.json`
- a text section whose words are a JS template (`export const html`, `words.js` helpers)
- a section file with a chart object, an HTML block, a draw function or `slots`/`names`/`format`

## Convert

Tell the user first: the machinery is replaced (`Src/App.jsx`, `main.jsx`, `frame.css`, `Src/Components`, `Src/Controls/FilterControl.jsx` and `FilterBar.jsx`, `Src/Filters/*.js`, `Src/Lib` but the host files, `Src/Dev`, `Tools`, `Analysis` machinery, the `package.json` scripts); hand edits there are lost.

```
node "<this skill>/starter/Tools/convert.mjs" "<dashboard folder>" --library "<design-library folder>"
npm install
npm run check
```

An existing dashboard with its own frame (an older side-menu or tabs copy) keeps working unchanged; to move it: `npm run shell -- SH-01`, then `npm run nav -- NV-01` or `NV-02`.

A dashboard already on this skill's machinery: `npm run convert`; it writes `page-map.json` (tabs and their sections from each section's `tab:`, each filter's place from its `place`).

What it does:
- Config fields and `Src/Shell/*.jsx` -> `Src/Shell/frame.html` (SH-01; an old tabs or side-menu shell also gets NV-01 or NV-02) and `Src/Shell/masthead.html`; the masthead's words go to the map (`title`, `description`, `prepared_by`, `date`, `logo`); a `{asOf}` period -> the period box `Src/Shell/masthead.visual.js` (file `"meta"`, `value = "as_of_month"`: "Sep 2026"). The old words showed the full date: `value = "as_of_date"`. The settings are deleted.
- A `{updated}` date leaves the date spot in `masthead.html` empty (note printed). To keep "Updated <date>": `data-visual-file="updated.visual.js"` on the date spot, and that file with `file = "meta"`, `value = "updated_date"`, `format = "text"` (`change-theme-or-layout.md`).
- `Themes/` and `"theme"` -> `Src/theme.css` (the library's block for that id; no such theme: rebuilt from `tokens.json` with a MANUAL line). A report's `themeOverrides` become tokens (`"--blue"`); its `"theme"` goes.
- Each config filter -> `Src/Filters/<name>.filter.jsx` (the dashboard's own control copy kept, the header added) and its place in the map; the other control copies go but CL-01 and CL-05.
- Each old visual -> `sN_<name>.visual.js`, re-added from the library by its recorded id and wiring; no id or wiring that no longer fits: a stub with a MANUAL line.
- Each old text section -> `sN_<name>.visual.js` reading one row: every metric its words printed is a `figure` const, with a format from its `words.js` helper. The analytic's stub return becomes `m = {...}; return {"data": {"rows": [m]}, "metrics": m}` (any other form: a MANUAL line). The sentences are the library's sample wording (MANUAL) until rewritten.
- Every old section file goes to `.visual.old.txt` beside it; check names it until deleted.

After:
- `npm run check`; fix each MANUAL line.
- Redo hand edits from each `.visual.old.txt` (column words: replace `h.title(c)`; text: the old sentences), then delete it.
- Text sections: the script gets every figure slot of the item; delete the `null` consts the old words did not use. The old CSS stays in the `.jsx` (`css`): keep its classes and `data-spot` spans in the rewritten sentences.
- `npm run shot -- <tab>` once per tab.
