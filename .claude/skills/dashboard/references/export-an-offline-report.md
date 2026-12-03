# Offline report file

One self-contained HTML file of chosen sections, every allowed filter choice precomputed; no server. Visual scripts and the runtime are inside it; ECharts is bundled. A freeform visual's `// loads:` library still comes from the internet. Run in the dashboard folder.

1. Agree: sections, filters the reader may change, fixed ones, the file name. "One file per region": one file with a region choice, or one locked file per region if readers must not see each other's numbers; ask.
2. `Reports/finance.json`:

```json
{ "title": "Cost trend: Commercial", "audience": "Finance leadership", "script": "finance.py", "output": "cost-trend-commercial",
  "sections": ["s1_paid_by_lob", "s2_paid_by_month"], "filters": { "lob": { "value": "Commercial", "locked": true } } }
```

- `sections` or `"tabs": [...]`; `filters`: `locked` fixes and hides, `"options": [...]` lets the reader pick; unlisted = All.
- Optional: `notice`, `notes`, `hide`, `inspect`, `parameters`, `combinations` (`only`, `except`), `themeOverrides` (tokens over `Src/theme.css`: `{"--blue": "#C62828"}`).

3. `Reports/finance.py`:

```python
from _report import build, load, metrics
report = load(__file__)
m = metrics("s2_paid_by_month", lob="Commercial")
report["notice"] = f"Commercial; data through {m['latest_label']}."
build(report)
```

Fill only what changes per run; never type numbers.

4. `npm run check`, then `python Reports/finance.py` -> `Exports/<output>_<date>.html`. Open it with no server: visuals draw, filters change them.

- Quick look: `npm run export -- 1,3` or `npm run export -- tabs:overview`.
- Export reads nothing from the library; the dashboard's own copies go in.
- Over 500 combinations or 25 MB: lock filters or use `combinations`.
- Add the report to the project map's `dashboard/` row.
