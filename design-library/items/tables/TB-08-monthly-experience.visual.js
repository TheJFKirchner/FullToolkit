// TB-08 monthly-experience, copied from the design library. Edit freely.
// Use for the regular monthly experience report: member months, paid, IBNR, incurred, percent complete, PMPM against plan and the variance by incurral month, with year-to-date and rolling-12 rows and months under 95% complete marked as estimates.
// data: title (figure, optional); label (text, one); members (number, one); paid (number, one); ibnr (number, one); incurred (number, one); complete (number, one); pmpm (number, one); plan (number, one); gap (text, one); gap-pct (text, one); status (text, one)
// recipe: One row per period; incurred = paid + ibnr; pmpm = incurred / members; complete: share complete as a fraction; the three _file sources are one row each, in the same columns
// frames: any
// from: design-library
const file        = "sample";
const title       = "title";       // a figure: the heading, a sentence with its figures
const label       = "group";
const members     = "volume";
const paid        = "paid";
const ibnr        = "ibnr";
const incurred    = "incurred";
const complete    = "complete";
const pmpm        = "pmpm";
const plan        = "plan";
const gap         = "gap";
const gap_pct     = "gap_pct";
const status      = "status";
const prior_file  = "prior";       // one row above the periods, the same columns
const ytd_file    = "ytd";         // one row under them
const roll_file   = "rolling";     // one row under that
const members_format  = ",";
const complete_format = ".1%";

export const css = `
.tw { overflow-x: auto; }
.mx { min-width: 800px; }
.mx th, .mx td { white-space: nowrap; }
.mx th { padding: 8px 8px; letter-spacing: .06em; }
.mx td { padding: 7px 8px; }
.mx th.pm, .mx td.pm { border-left: 1.5px solid var(--tbl-rule); }
.mx td.pmv { font-weight: 600; color: var(--card-ink, var(--navy)); }
.mx tr.pri td { color: var(--card-muted, var(--muted)); border-bottom: 1.5px solid var(--tbl-rule-strong); }
.mx tr.pri td.pmv { color: var(--card-muted, var(--muted)); }
.mx tr.est td.e { font-style: italic; }
.mx .tag { display: inline-block; margin-left: 6px; padding: 0 5px; font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; font-style: normal; color: var(--card-muted, var(--muted)); border: 1px solid currentColor; border-radius: var(--radius); }
.mx .pc { display: inline-block; min-width: 46px; margin-left: 6px; font-size: .9em; color: var(--card-muted, var(--muted)); }
.mx tfoot td { padding: 8px 8px; }
.mx tfoot tr + tr td { border-top: 1px solid var(--tbl-rule); }
`;

export const sample = {
  "sample": [
 {"title": "Year to date runs $3.10 PMPM (0.7%) over plan; the largest overruns are still estimates", "group": "Jan", "volume": 10000, "paid": 4120, "ibnr": 30, "incurred": 4150, "complete": 0.993, "pmpm": 415, "plan": 420, "gap": "▼ −5.00", "gap_pct": "−1.2%", "status": "good"},
 {"group": "Feb", "volume": 10050, "paid": 4120, "ibnr": 60, "incurred": 4180, "complete": 0.986, "pmpm": 415.92, "plan": 420, "gap": "▼ −4.08", "gap_pct": "−1.0%", "status": "good"},
 {"group": "Mar", "volume": 10100, "paid": 4190, "ibnr": 110, "incurred": 4300, "complete": 0.974, "pmpm": 425.74, "plan": 420, "gap": "▲ +5.74", "gap_pct": "+1.4%", "status": "bad"},
 {"group": "Apr", "volume": 10100, "paid": 3980, "ibnr": 280, "incurred": 4260, "complete": 0.934, "pmpm": 421.78, "plan": 420, "gap": "▲ +1.78", "gap_pct": "+0.4%", "status": "bad"},
 {"group": "May", "volume": 10150, "paid": 3700, "ibnr": 650, "incurred": 4350, "complete": 0.851, "pmpm": 428.57, "plan": 420, "gap": "▲ +8.57", "gap_pct": "+2.0%", "status": "bad"},
 {"group": "Jun", "volume": 10200, "paid": 2420, "ibnr": 1980, "incurred": 4400, "complete": 0.55, "pmpm": 431.37, "plan": 420, "gap": "▲ +11.37", "gap_pct": "+2.7%", "status": "bad"},
  ],
  "prior": [
 {"group": "Jul to Dec, prior", "volume": 59400, "paid": 23880, "ibnr": 20, "incurred": 23900, "complete": 0.999, "pmpm": 402.36, "plan": 400, "gap": "▲ +2.36", "gap_pct": "+0.6%", "status": "bad"},
  ],
  "ytd": [
 {"group": "Year to date", "volume": 60600, "paid": 22530, "ibnr": 3110, "incurred": 25640, "complete": 0.879, "pmpm": 423.1, "plan": 420, "gap": "▲ +3.10", "gap_pct": "+0.7%", "status": "bad"},
  ],
  "rolling": [
 {"group": "Rolling 12 months", "volume": 120000, "paid": 46410, "ibnr": 3130, "incurred": 49540, "complete": 0.937, "pmpm": 412.83, "plan": 410.1, "gap": "▲ +2.73", "gap_pct": "+0.7%", "status": "bad"},
  ],
};

export const basisLine = "Paid through Jun &middot; year to date Jan to Jun, rolling 12 Jul to Jun &middot; incurred = paid + IBNR &middot; PMPM = incurred / member months &middot; total plan weighted by member months &middot; sample values";

export const motionJs = `
(function () {
  function bind() {
    document.querySelectorAll('button[data-csv]').forEach(b => {
      if (b._csv) return; b._csv = true;
      b.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\\ufeff' + Array.from(b.closest('.lib-card').querySelector('table').rows, r => Array.from(r.cells, c => '"' + c.innerText.trim().replace(/"/g, '""') + '"')).join('\\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'table.csv'; a.click(); };
    });
  }
  bind(); window.addEventListener('item:draw', bind);
})();
`;

export default (rows, h, files) => {
  const fx = v => v == null ? "" : v.toFixed(2);
  const n = v => h.format(v, members_format);
  const below = 0.95;                  // periods under this share complete are marked as estimates
  const lead = rows.length - 1;        // the row to mark as the lead row
  const cells = (r, est) => h.html`<td>${n(r[members])}</td><td>${n(r[paid])}</td><td>${n(r[ibnr])}</td><td class="${est ? "e" : ""}">${n(r[incurred])}</td><td>${h.format(r[complete], complete_format)}</td><td class="pm pmv ${est ? "e" : ""}">${fx(r[pmpm])}</td><td>${fx(r[plan])}</td><td class="left ${est ? "e" : ""}"><span class="lib-delta ${r[status]}">${r[gap]}</span><span class="pc">${r[gap_pct]}</span></td>`;
  const line = (r, cls) => h.html`<tr class="${cls}"><td class="left">${r[label]}</td>${cells(r, false)}</tr>`;
  return h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>${h.first(rows, title)}</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
<p class="cap">Experience by incurral month, $ PMPM against plan; <span class="tag">est.</span> under ${h.format(below, ".0%")} complete, incurred includes IBNR</p>
<div class="tw">
<table class="lib-table mx">
<thead><tr><th class="left">Incurred</th><th>Member months</th><th>Paid ($K)</th><th>IBNR ($K)</th><th>Incurred ($K)</th><th>Complete</th><th class="pm">PMPM ($)</th><th>Plan ($)</th><th class="left">Against plan</th></tr></thead>
<tbody>${(files[prior_file] || []).map(r => line(r, "pri"))}${rows.map((r, i) => { const est = r[complete] < below; return h.html`<tr class="${est ? "est" : ""} ${i === lead ? "on" : ""}"><td class="left">${r[label]}${est ? h.html`<span class="tag">est.</span>` : ""}</td>${cells(r, est)}</tr>`; })}</tbody>
<tfoot>${(files[ytd_file] || []).map(r => line(r, ""))}${(files[roll_file] || []).map(r => line(r, ""))}</tfoot>
</table>
</div>
</div>`;
};
