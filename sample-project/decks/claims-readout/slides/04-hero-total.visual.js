// HC-15 figure-tiles, copied from the design library. Edit freely.
// data: label (text, one); value (number, one); note (text, optional); status (text, optional); unit (text, optional)
const file   = "reports/claims-review::paid_by_type::by_claim_type";
const label  = "claim_type";
const value  = "paid_amount";
const note   = null;      // null: no note line
const status = null;        // a column holding good, bad or neutral
const unit   = null;      // each row's own number format ("$short", ".0%", "short.2"); null: format for every tile
const format = "$short";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
  <div class="lib-card ${status ? r[status] : ""}">
    <div class="lib-lab">${r[label]}</div>
    <div class="lib-big">${h.format(r[value], unit && r[unit] ? r[unit] : format)}</div>
    ${note ? h.html`<div class="lib-sub">${r[note]}</div>` : ""}
  </div>`)}
</div>`;
