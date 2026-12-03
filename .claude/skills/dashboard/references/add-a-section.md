# Add a chart, table or hero card

Run in the dashboard folder.

## 1. Pick the item

- Library: `design-library` beside a `.claude` folder above the dashboard, else `--library <folder>` on the command. Nothing is saved in the dashboard; it keeps its own copies.
- Index: `support/index/charts.md`, `tables.md`, `hero-cards.md`. Pick by the claim the section makes.
- `npm run show -- <id>`: the column consts its visual names and the table columns that fit each.
- Only items with a visual script can be added; another stops with a message.

## 2. Add it

```
npm run new-section -- paid_by_type --use CT-34 --page overview --tables claims --slot label=claim_type --slot value=paid_amount
```

| Part | Is |
| --- | --- |
| `paid_by_type` | a short name; files become `sN_paid_by_type.jsx` and `.visual.js` |
| `--use` | the item id |
| `--page` | a tab id in `page-map.json` (`npm run status`); a new id needs `--new-tab "Trend"` (its label): the tab is added last in the map |
| `--tables` | a table (`npm run status`) |
| `--slot <slot>=<column>[,<column>]` | a table column per slot; `rows` counts rows |

Shaping options: `--agg mean|count`, `--by <col>` (one series per value), `--month` / `--period quarter|year`, `--top N`, `--share`, `--compare col=A,B`, `--size half`, `--title`, `--note "a | b"`.

Writes:
- `sN_<name>.jsx`: `meta` (tables, x, y, agg ...: Python's instructions), `headline`, `note`, `basis`, and `<Item use=... script={visual} rows={data.rows} ... />`.
- `sN_<name>.visual.js`: the item's file (sample dropped, its css inside); header `file` = the section id, each slot const = the column of the section's rows.
- The section's id at the end of that tab's `sections` in `page-map.json` (`--top`: first). Move it later by moving the line.

Prints: the visual's header, the words to write (title, note, basis, column words), then every `check:`, `note:`, `info:` and `MANUAL:` line.

## Stops and MANUAL lines

- A column not in the table: `STOP: column "paid" is not in claims (its columns: ...)`. Nothing written.
- A required slot with no column (or one of the wrong kind): its const is `null` with `// MANUAL:` on its line. Fix: add the column to `meta` (x or y), set the const to the rows' column.
- An optional slot not given: `null`, an `info:` line.
- A slot the item lacks: ignored, a `note:` line.
- A `figure` slot takes a column (its first value), never a typed number.

## Numbers by hand

No `--slot`: a stub function in `Analysis/<tab>.py`, tied by the section id:

```python
@section("s2_key_figures", tables=["claims"])
def key_figures(t):
    c = t.claims                       # filtered
    rows = [{"label": "Paid", "value": float(c["paid_amount"].sum())}]
    return {"data": {"rows": rows}, "metrics": {"paid": rows[0]["value"]}}
```

- Row keys are the columns the visual's header names.
- Numbers stay numbers; a share is a ratio (0.066). Every figure a reader reads is a column (a total, a share, a running total).
- `python Analysis/check.py --show <id>`: its rows and metrics.

## Freeform visuals

D3, Chart.js and the like: the script returns `(el) => { ... }` and lists its library under `// loads:`; the page loads it once (needs internet).

## Check and look

- `npm run check`: no ERROR. It runs every visual in Node on the rows at All: a missing column or a failing script is an error; sample wording, typed figures, MANUAL lines and formats are warnings; `warning: ... too many series or points` is information.
- When every section is in: `npm run shot -- <tab>`; fix each `check` line it prints.
- Then write the title as a finding and a bullet that adds to it (`change-a-section.md`).

## Add a motion to a section

- A motion is added to a chart, table or hero card the dashboard already has; it brings no chart.
- `npm run motion -- <MO id>` copies it to `Src/Motion/<name>.js`, once. Then one line in `page-map.json`: `"motion": { "s4_by_region": "grow" }`, or `{ "kind": "focus", "on": "West" }` for one with settings.
- MO-01 draw-in (lines draw), MO-02 grow (bars rise), MO-03 count-up (big figures), MO-04 focus (one item stays in colour; `on`).
- Plays once as the section first comes into view; a filter change does not replay it. Replay button; print, export and reduced motion show the end state.
- Needs the current `Src/Lib/host-runtime.js`: `npm run update-library`. `npm run check` flags a motion with no file or no section.
