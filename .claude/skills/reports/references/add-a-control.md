# Add a reader input (a control)

- A control is copied from the library into three small files: `controls/<name>.html` (its options), `controls/<name>.js` (what each value shows, then the script that does it) and `controls/<name>.css`.
- Where it sits is its line in `page-map.json`, `controls`: `"masthead"` (under the page top) or a section id.
- It changes what is shown, never the data.

Pick one: the library's `support/index/controls.md` (CL-05 dropdown, CL-06 multi-select, CL-08 toggle ...).

Add it (in the report folder; needs Node.js)
```
python run.py add-control view --use CL-05 --shows month=s1_paid_by_month --shows type=s2_paid_by_type,summary
python run.py add-control region --use CL-06 --in s3_table --rows s3_table
python run.py add-control detail --use CL-10 --in s3_table --shows open=s3_table.body --shows closed= --label "detail table" --start closed
```
- `--shows <value>=<target>[,<target>]`: a target is a section (file id, name or number) or a text name. `<section>.body` is the section's content below its header (the control stays); `<section>.visual` only its visual. They are the page ids `<section id>_body`, `_visual`. `<value>=` alone keeps the value with nothing shown. A target not on the page stops the build.
- `--label "words"`: the control's label (default: its name). `--start open|closed`: for a control whose script has `const start`.
- `--rows <section>`: that section's table rows are matched by the control's value.
- `--in <section>`: in that section's header, above its visual; default under the masthead. Either way it writes the control's line in the map; move it later by changing that line.
- It prints the value it sends, the options in the copy and the list written.
- The copy keeps the library's sample options: rewrite them in `controls/<name>.html` (text and `data-value`) to the `--shows` values.
- Starting value: the option marked `selected`, else the first. Targets it does not list start hidden. To start with everything shown: an `all` option, `"all": [every target]`.

The list, at the top of `controls/<name>.js`
```js
// CL-05 dropdown, copied from the design library. Edit freely.
const name  = "view";
const shows = { "month": ["s1_paid_by_month"], "type": ["s2_paid_by_type", "summary"] };
const rows  = ["s3_table"];     // sections whose table rows it matches; [] for none
```
- Keys of `shows` are the control's values (a toggle's: `true`, `false`); edit the options in the `.html` and this list together.
- One value (dropdown, buttons, period switch, toggle): a listed target shows only while the current value lists it.
- A list (multi-select, chips): a listed target shows when any chosen value lists it, or nothing is chosen.
- A target listed nowhere is always shown. The starting value is applied when the page opens.
- A hidden section also leaves the side menu or tabs.

Table rows (`rows`)
- Each row is matched by its `data-value`: write it on the `<tr>` in the table's visual, `data-value="${r[label]}"`.
- Range and date controls match a number or a `YYYY-MM` / `YYYY-MM-DD` value between their ends; search matches the row's text.

Drop it: delete its line from the map's `controls` (and its three files).

If a part is missing
- `check:` a target that is not on the page, a control with an empty `shows` and no `rows`, a control file the map does not list.
- CL-02 and CL-03 work once per page: a second copy is refused.
- Buttons that do something (download) and chips (a removed chip comes back only on reload): wire them yourself, `document.addEventListener('item:change', e => { /* e.detail.id, e.detail.value */ })`.

Build and look: `python run.py report`.
