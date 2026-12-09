# A visual with no library item

Only when nothing in the library's index fits. Run in the dashboard folder.

## Make it

```
npm run new-section -- claims_per_lob --own chart --page overview --tables claims --slot label=line_of_business --slot value=rows
```

- `--own chart`: starts from CT-34 (bars); `--own html`: from TB-09 (a table). Line 1 of the script says `// own`.
- No `--slot`: a text column with few values and the first number column are picked.
- Every option of `add-a-section.md` works.
- A table of several text columns: `--slot label=division,claim_type --slot value=paid_amount,rows` gives `x` and `keys` in `meta`; the header lists the columns.

## Make it yours (in `sN_<name>.visual.js`)

- An ECharts option: any option (echarts.apache.org/en/option.html); data from `rows.map(r => r[label])`.
- HTML: `` h.html`...` `` with the kit classes (`lib-panel`, `lib-table`, `lib-cards`, `lib-card`, `lib-lab`, `lib-big`; design-library `support/using-items.md`). Values are escaped.
- Freeform: return `(el) => { ... }`; list the library under `// loads: <url>`.
- Colours: `"var(--blue)"` and the other tokens; `h.theme` only to compute with a colour.
- A new column const: add it to the header (`const target = "plan_amount";`) and to the rows (`meta.y` or `Analysis/<tab>.py`).
- No figure worked out in the script: a mark ECharts places itself is fine (`markLine: { data: [{ type: "average" }] }`).

Example: horizontal bars with an average line.

```js
export default (rows, h) => ({
  grid:   { left: 8, right: 40, top: 8, bottom: 8, containLabel: true },
  xAxis:  { type: "value", axisLabel: { formatter: h.fmt(format) } },
  yAxis:  { type: "category", inverse: true, data: rows.map(r => r[label]) },
  series: value.map(c => ({
    type: "bar", name: h.title(c), barMaxWidth: 40,
    label: { show: true, position: "right", formatter: h.fmt(format) },
    markLine: { symbol: "none", lineStyle: { type: "dashed", color: "var(--muted)" }, data: [{ type: "average" }] },
    data: rows.map(r => r[c]),
  })),
});
```

## Check

- `npm run check`, then `npm run shot -- <tab>` once.
- Liked: `../save-a-visual-to-the-library.md`.
