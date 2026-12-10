// MH-01 lead-figure-trend, copied from the design library. Edit freely.
// data: value (text, figure)
const file   = "sample";
const value  = "through";
const format = "text";

export const sample = [
 {"through": "June"},
];

export default (rows, h) => h.html`Data through ${h.format(h.first(rows, value), format)}`;
