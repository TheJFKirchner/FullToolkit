// MH-04 compact-bar, copied from the design library. Edit freely.
// data: value (text, figure)
const file   = "meta";
const value  = "as_of_month";
const format = "text";

export default (rows, h) => h.html`Data through ${h.format(h.first(rows, value), format)}`;
