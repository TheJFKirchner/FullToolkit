// Number formats for sections and library items: the design library's specs, the same everywhere.
// format(v, spec): spec is ",", "$,", "short", "$short" (each may end .0 to .3), "$cents", ".0%" to ".3%", "month",
// "text", a pattern holding {v} ("{v} days"); "+" before any shows the sign. A missing value prints "".
// h: the helpers a library chart's option function takes, (rows, h) => option.
import { core } from "./runtime.js";

/** column: with a spec map ({"paid": "$,"}), the column the value comes from */
export const format = (v, spec, column) => core.format(v, spec, column);
export const fmt = (spec, column) => core.fmt(spec, column);
export const title = (c) => core.title(c);

/** the helpers given to a pasted chart function: h.fmt, h.format, h.title, h.first, h.unique, h.theme */
export function helpers(theme) {
  return core.helpers(theme);
}
