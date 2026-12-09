// TB-01 ledger-meters, copied from the design library. Edit freely.
// Use for a monthly or quarterly cost readout against plan: paid and PMPM by service category against plan, each PMPM with an inline meter carrying a plan tick (over plan in the bad colour), the gap to plan in dollars and percent, the lead row marked and a CSV button.
// data: title (figure, optional); caption (figure, optional); label (text, one); paid (number, one); pmpm (number, one); plan (number, one); gap (text, one); gap-pct (text, one); status (text, one); pmpm-bar (number, one); plan-bar (number, one); total-paid (figure, optional); total-pmpm (figure, optional); total-plan (figure, optional); total-gap (figure, optional); total-gap-pct (figure, optional); total-status (figure, optional)
// recipe: title, caption: the heading (a finding, with its figures) and the line under it; pmpm-bar, plan-bar: pmpm and plan as % of the meter scale (the sample: $0 to $140); gap: pmpm minus plan as text with its arrow (▲ +6.00, ▼ −1.00); status: bad over plan, good under
// frames: any
// from: james-themes
const file          = "sample";
const title         = "title";            // a figure: the heading, a sentence with its figures; null: no heading
const caption       = "caption";          // a figure: the line under it; null: none
const label         = "service_category";
const paid          = "paid";
const pmpm          = "pmpm";
const plan          = "plan";
const gap           = "gap";
const gap_pct       = "gap_pct";
const status        = "status";
const pmpm_bar      = "pmpm_bar";
const plan_bar      = "plan_bar";
const total_paid    = "total_paid";       // null: no total figure
const total_pmpm    = "total_pmpm";
const total_plan    = "total_plan";
const total_gap     = "total_gap";
const total_gap_pct = "total_gap_pct";
const total_status  = "total_status";
const paid_format   = ",";

export const css = `
.tw { overflow-x: auto; }
.lg { min-width: 700px; }
.lg th, .lg td { white-space: nowrap; }
.lg td.val .lib-meter { position: relative; width: 150px; margin-right: 12px; }
.lg td.val .lib-meter i { position: absolute; top: -4px; width: 3px; height: 20px; background: var(--card-ink, var(--navy)); }
.lg td.val .n { display: inline-block; min-width: 56px; text-align: right; font-weight: 600; }
.lg td.pct { color: var(--card-muted, var(--muted)); }
.legend { margin: 0 0 4px; font-size: var(--card-note-size, 13px); color: var(--card-muted, var(--muted)); }
.legend .tk { display: inline-block; width: 3px; height: 14px; margin: 0 6px -2px 0; background: var(--card-ink, var(--navy)); }
`;

export const sample = [
 {"title": "Pharmacy runs 7.3% over plan; the total is $7.00 PMPM over", "caption": "Incurred PMPM by service category against plan; 120,000 member months", "service_category": "Inpatient", "paid": 15120, "pmpm": 126, "plan": 120, "gap": "▲ +6.00", "gap_pct": "+5.0%", "status": "bad", "pmpm_bar": 90, "plan_bar": 85.71, "total_paid": 53280, "total_pmpm": 444, "total_plan": 437, "total_gap": "▲ +7.00", "total_gap_pct": "+1.6%", "total_status": "bad"},
 {"service_category": "Outpatient", "paid": 11880, "pmpm": 99, "plan": 100, "gap": "▼ −1.00", "gap_pct": "−1.0%", "status": "good", "pmpm_bar": 70.71, "plan_bar": 71.43},
 {"service_category": "Professional", "paid": 13440, "pmpm": 112, "plan": 115, "gap": "▼ −3.00", "gap_pct": "−2.6%", "status": "good", "pmpm_bar": 80, "plan_bar": 82.14},
 {"service_category": "Pharmacy", "paid": 10560, "pmpm": 88, "plan": 82, "gap": "▲ +6.00", "gap_pct": "+7.3%", "status": "bad", "pmpm_bar": 62.86, "plan_bar": 58.57},
 {"service_category": "Other", "paid": 2280, "pmpm": 19, "plan": 20, "gap": "▼ −1.00", "gap_pct": "−5.0%", "status": "good", "pmpm_bar": 13.57, "plan_bar": 14.29},
];

export const basisLine = "Incurred 12 months, three months' run-out, completed &middot; PMPM = paid / member months &middot; meters on a $0 to $140 scale &middot; sample values";

export const motionJs = `
(function () {
  function bind() {
    document.querySelectorAll('button[data-csv]').forEach(b => {
      if (b._csv) return; b._csv = true;
      b.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\\ufeff' + Array.from(b.closest('.lib-panel').querySelector('table').rows, r => Array.from(r.cells, c => '"' + c.innerText.trim().replace(/"/g, '""') + '"')).join('\\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'table.csv'; a.click(); };
    });
  }
  bind(); window.addEventListener('item:draw', bind);
})();
`;

export default (rows, h) => {
  const fx = v => v == null ? "" : v.toFixed(2);
  const first = c => c == null ? null : h.first(rows, c);
  const lead = 3;   // the row to mark as the lead row
  return h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>${first(title) == null ? "" : first(title)}</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
${first(caption) == null ? "" : h.html`<p class="cap">${first(caption)}</p>`}
<p class="legend"><span class="tk"></span>Plan on each meter; meter in the bad colour when over plan</p>
<div class="tw">
<table class="lib-table lg">
<thead><tr><th class="left">${h.title(label)}</th><th>Paid ($K)</th><th>PMPM ($)</th><th>Plan ($)</th><th>Against plan ($)</th><th>Against plan (%)</th></tr></thead>
<tbody>${rows.map((r, i) => h.html`<tr class="${i === lead ? "on" : ""}"><td class="left">${r[label]}</td><td>${h.format(r[paid], paid_format)}</td><td class="val"><span class="lib-meter"><b class="${r[status] === "bad" ? "bad" : ""}" style="width: ${r[pmpm_bar]}%;"></b><i style="left: ${r[plan_bar]}%;"></i></span><span class="n">${fx(r[pmpm])}</span></td><td>${fx(r[plan])}</td><td><span class="lib-delta ${r[status]}">${r[gap]}</span></td><td class="pct">${r[gap_pct]}</td></tr>`)}</tbody>
<tfoot><tr><td class="left">Total</td><td>${h.format(first(total_paid), paid_format)}</td><td class="val"><span class="n">${fx(first(total_pmpm))}</span></td><td>${fx(first(total_plan))}</td><td><span class="lib-delta ${first(total_status)}">${first(total_gap)}</span></td><td class="pct">${first(total_gap_pct)}</td></tr></tfoot>
</table>
</div>
</div>`;
};
