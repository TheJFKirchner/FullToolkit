// own
// note: The total paid as one large figure. Reads the metrics of the claims report's month section (its total).
// data: total (number, one)
const file   = "reports/claims-review::s1_paid_by_month::metrics";
const total  = "total";
const format = "$short";

export default (rows, h) => h.html`
<div class="stat"><p class="stat-value hero plain">${h.format(h.first(rows, total), format)}</p></div>`;
