// The date spot's box: the day the data was pulled (MH-04 compact-bar's date). Edit freely.
// data: value (text, figure)
const file   = "meta";
const value  = "updated_date";
const format = "text";

export default (rows, h) => h.html`${h.format(h.first(rows, value), format)}`;
