# Change a section

Run in the dashboard folder. `npm run status` lists each section's id, label (S5), file and metrics.

## The two files

`Src/Sections/s1_paid_by_lob.jsx`: the numbers and the words.

```jsx
import Item from '../Components/Item.jsx';
import visual from './s1_paid_by_lob.visual.js?raw';
export const meta = { id: 's1_paid_by_lob', title: 'Paid by line of business', use: 'CT-34', size: 'half',
  tables: ['claims'], x: 'line_of_business', y: ['paid_amount'], agg: 'sum', ignore: ['lob'] };
export const headline = '{largest_label|name} is paid most, {largest|compact}';
export const note = `- {smallest_label|name} is paid least, {smallest|compact}.`;
export const basis = 'Comes from claims data, January to June 2026; paid claims only';
export default function Section({ data, metrics }) {
  return <Item use="CT-34" script={visual} rows={data.rows} basis={basis} metrics={metrics} />;
}
```

- `meta`: table, group column (`x`), number columns (`y`), `agg`; also `keys` (more group columns), `figures` (columns a figure slot reads: added up over the filtered table and put on every row), `by`, `top`, `period`, `shape`, `ignore` (filters it does not follow).
- `<Item>` props: `script`, `rows`, `basis`, `metrics`, `css`, `js` (the item's own), `keyHtml`, `height={300}`.

`Src/Sections/s1_paid_by_lob.visual.js`: the visual, edited freely.

```js
// CT-34 plain-bars, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "s1_paid_by_lob";
const label  = "line_of_business";
const value  = ["paid_amount"];
const format = "$short";

export default (rows, h) => ({ ... });
```

- Header consts: `file` (always the section id), one per slot (a column, a list, or `null`), `format` / `<slot>_format` (one spec, or `{"column": "spec"}`).
- The function gets the rows already filtered; it adds, sorts and aggregates nothing.

## Common edits

| Change | Where |
| --- | --- |
| Title, note, basis | `.jsx` (`headline`, `note`, `basis`), or `npm run reword -- <id> --title ... --note "a \| b" --basis ...` |
| Column words (legend, headings, tile labels) | the script: replace `h.title(c)` with your words |
| Number format | the script's `format` const (below) |
| Another series | add the column to `meta.y` and to the slot's list in the header |
| One series per category | `by: '<col>'` in `meta`; the header lists the columns the rows get |
| Axis names, ranges, colours | the option in the script; colours only `"var(--blue)"` and the other tokens |
| A reference line, a total, a share | a column from Python (`meta` or `Analysis/<tab>.py`), read in the script; never worked out there |
| Height | `height={300}` on `<Item>`; all charts: `--chart-height` in `Src/custom.css` |
| Width | `size: 'half'` in `meta` |
| Its tab, or its place on the tab | its line in `page-map.json`, never here |

## Formats (`format` consts)

| Spec | 8228157.12 / 0.0523 shows |
| --- | --- |
| `","` | 8,228,157.12 |
| `"$,"` | $8,228,157 |
| `"$cents"` | $8,228,157.12 |
| `"short"` / `"$short"` | 8.2M / $8.2M |
| `".0%"` `".1%"` `".2%"` | a ratio as percent: 5% / 5.2% / 5.23% |
| `"+"` before any | always a sign |
| `"month"` | 2026-06 as Jun 26 (axes; in words use `{x\|month}`, Jun 2026) |
| `"text"` | as is |
| `"{v} days"` | a pattern |

In a script: `h.fmt(spec)` for any ECharts formatter, `h.format(value, spec)` for text.

## Formats in words (`{metric|format}` in headline, note, basis)

`pct:1` (ratio to %), `change` (up 5.2%), `pts`, `compact` ($1.2M), `money`, `money:2`, `short`, `int`, `name`, `month` (Jun 2026). `pct` takes a ratio, never a number already times 100.

## Swap the visual for another item

```
npm run swap -- s4_paid_by_type CT-35 [--spot chart-2] [--slot plan=plan_amount]
```

- Writes the new item's script (`item.js script <new> --from <old>`): `file` and every slot both items share (with its format) carried over.
- Asks only for the new item's other slots: `--slot`, else a MANUAL line on the const; prints them.
- `meta.use`, the `<Item use>` and the item's own CSS, script and key follow.
- The old script: `sN_<name>.visual.old.txt` (check names it until deleted). Redo hand edits, then delete it.
- `--spot chart-2` (or `note`): the section's second box, `.visual-2.js`.

## Check and look

- `npm run check`: no ERROR; read each `check: <file>.visual.js:` warning.
- When done: `npm run shot -- <tab>`; fix each `check` line printed (it names the visual file and the setting).
- Screen readers: the runtime describes each chart from its title and basis line, with a hidden table of its values.
