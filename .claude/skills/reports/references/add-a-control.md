# Add a reader input (a control)

- A control is copied from the library into `controls/<name>.html`, under the masthead or inside a section.
- It changes what is shown, never the data. Its own file lists what each value shows (`data-shows`) and carries the script that does it.

Pick one: the library's `support/index/controls.md` (CL-05 dropdown, CL-06 multi-select, CL-08 toggle ...).

Add it (in the report folder; needs Node.js)
```
python run.py add-control view --use CL-05 --shows month=s1_paid_by_month --shows type=s2_paid_by_type,summary
python run.py add-control region --use CL-06 --in s3_table --rows s3_table
```
- `--shows <value>=<target>[,<target>]`: a target is a section (file id, name or number) or a text name.
- `--rows <section>`: that section's table rows are matched by the control's value.
- `--in <section>`: inside it; default under the masthead.
- It prints the value it sends, the values in the copy and the list written.
- The copy keeps the library's sample options: rewrite them (text and `data-value`) to the `--shows` values; a one-value control needs a starting value that lists every target (`"all": [...]`), or those targets start hidden.

The list, in the control's file
```html
<script type="application/json" data-shows>{"month": ["s1_paid_by_month"], "type": ["s2_paid_by_type", "summary"], "rows": ["s3_table"]}</script>
```
- Keys are the control's values (a toggle's: `true`, `false`); edit the options and the list together.
- One value (dropdown, buttons, period switch, toggle): a listed target shows only while the current value lists it.
- A list (multi-select, chips): a listed target shows when any chosen value lists it, or nothing is chosen.
- A target listed nowhere is always shown. The starting value is applied when the page opens.
- A hidden section also leaves the side menu or tabs.

Table rows (`rows`)
- Each row is matched by its `data-value`: write it on the `<tr>` in the table's visual, `data-value="${r[label]}"`.
- Range and date controls match a number or a `YYYY-MM` / `YYYY-MM-DD` value between their ends; search matches the row's text.

If a part is missing
- `check:` a target that is not on the page, or a control with no list.
- CL-02 and CL-03 work once per page: a second copy is refused.
- Buttons that do something (download) and chips (a removed chip comes back only on reload): wire them yourself, `document.addEventListener('item:change', e => { /* e.detail.id, e.detail.value */ })`.

Build and look: `python run.py report`.
