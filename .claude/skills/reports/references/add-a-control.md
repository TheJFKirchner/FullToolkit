# Add a reader input (a control)

- A control changes what is shown, never the data.
- One set of three files per kind (`controls/<kind>.html`, `.css`, `.js`); one line per control in `page-map.json`, `controls`. Never a new file per use.
- Kinds: the library's `support/index/controls.md` (CL-05 dropdown, CL-06 multi-select, CL-10 show-hide ...). Never a link to the library: the files are the report's copies.

Copy a kind (from the library)
```
python run.py control CL-05
```
- Copies the three files once. Run again: says so, changes nothing (`--again` copies over your edits).
- Prints a line to paste into the map, and the keys of that kind.

Add a line
```json
"controls": [
  { "kind": "dropdown", "label": "View", "place": "masthead", "options": { "Region": ["s1_by_region"], "Month": ["s2_by_month", "s3_detail"] } },
  { "kind": "show-hide", "label": "detail chart", "place": "s3_detail", "shows": ["s3_detail.body"], "start": "closed" }
]
```
- `kind`: the files' name. `label`: the control's words. `place`: `"masthead"` or a section id (its header).
- `options`: option label, then what it shows. The first option is chosen at load (`start` names another). Targets listed under no chosen option are hidden; a target in no option is always shown.
- A target: a section id, `<section>.body` (content below the header), `<section>.visual`, a text name. One not on the page stops the build and names it.
- `shows`: targets a show-hide (or toggle) shows when open. `start`: `"closed"` (default) or `"open"`.
- Other keys are the kind's own: `rows` (sections whose table rows match each row's `data-value`), `min`, `max`, `step`, `placeholder` ... `python run.py control <id>` lists them.
- Shortcut for the same edit: `python run.py add-control CL-05 --label "Region" --place masthead --option "East=s1,s2" --option "West=s3"` (copies the kind if missing, appends the line).
- A dropdown in the masthead switching sections on one tab: place it in that tab's first section (`place`), or say in a note that it acts on that tab.
- A second control of a kind is another line; no new files.

Another look
- Copy the kind's files as `<kind>-2.html`, `.css`, `.js`; edit them (and `data-control` in the html, the kind word in the js); use `"kind": "<kind>-2"`.

Older form
- `controls` as an object, one set of files per control, still builds. `python run.py list` says "older form".
- `python run.py convert-controls`: each control that names its library id on line 1 becomes a map line (kind's files copied, old ones kept as `*.old.txt`). One not recognised: nothing changes, it is named.

Drop one: delete its line.

Build and look: `python run.py report`, `python run.py shot`.
