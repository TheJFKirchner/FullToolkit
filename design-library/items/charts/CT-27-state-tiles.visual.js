// CT-27 state-tiles, copied from the design library. Edit freely.
// Use for comparing every state fairly whatever its area, such as PMPM trend by state: equal square tiles in the usual 11 by 8 US layout shaded in four steps, the highest, lowest and steps beside, optional region and state highlights.
// data: name (text, one); value (number, one); label (text, optional); group (text, optional); small (number, optional); breaks (figure, optional); chosen-name (figure, optional); chosen-group (figure, optional)
// recipe: name: a state code (NY) or full name; label: the value as shown (+5.5%), else the value is printed; group: the region (hover, chosen-group); small: 1 under the volume floor (outlined, unshaded); breaks: three cuts between the shades, such as 3 6 9
// from: james-themes
const file         = "sample";
const name         = "area";
const value        = "trend";
const label        = "shown";        // the value as shown (+5.5%); null: the value is printed
const group        = "cluster";      // the region, for hover and chosen_group; null: none
const small        = "low_volume";   // 1 under the volume floor (outlined, unshaded); null: none
const breaks       = "cuts";         // a figure: three cuts between the shades, such as 3 6 9; null: even steps
const chosen_name  = "pick";         // a figure: one area to outline; null: none
const chosen_group = "pick_group";   // a figure: one group kept at full colour, the rest dimmed; null: none

/* Plain SVG. The 11 by 8 grid (Alaska and Hawaii apart, DC included) lives in the script: a row names an area by code
   or full name. Four shades of the blue by opacity, cut at the breaks. */

export const css = `
.chart g.tile { outline: none; }
.chart g.tile:hover .face { stroke: var(--navy); stroke-width: 2.5px; stroke-dasharray: none; }
.chart g.tile:focus-visible .face { stroke: var(--ink); stroke-width: 3px; stroke-dasharray: none; }
`;

export const sample = [
 {"area": "ME", "trend": 4, "shown": "+4.0%", "cluster": "Group A", "cuts": "5 7 9", "pick": null, "pick_group": null},
 {"area": "WI", "trend": 5, "shown": "+5.0%"},
 {"area": "NH", "trend": 4.5, "shown": "+4.5%"},
 {"area": "WA", "trend": 6.5, "shown": "+6.5%"},
 {"area": "ID", "trend": 7.5, "shown": "+7.5%"},
 {"area": "MN", "trend": 5, "shown": "+5.0%"},
 {"area": "IL", "trend": 6, "shown": "+6.0%"},
 {"area": "MI", "trend": 5.5, "shown": "+5.5%"},
 {"area": "NY", "trend": 7, "shown": "+7.0%"},
 {"area": "MA", "trend": 6.5, "shown": "+6.5%"},
 {"area": "OR", "trend": 6, "shown": "+6.0%"},
 {"area": "NV", "trend": 10, "shown": "+10.0%"},
 {"area": "IA", "trend": 4.5, "shown": "+4.5%"},
 {"area": "IN", "trend": 6.5, "shown": "+6.5%"},
 {"area": "OH", "trend": 6, "shown": "+6.0%"},
 {"area": "PA", "trend": 6.5, "shown": "+6.5%"},
 {"area": "NJ", "trend": 7.5, "shown": "+7.5%"},
 {"area": "CT", "trend": 7, "shown": "+7.0%"},
 {"area": "RI", "trend": 5.5, "shown": "+5.5%"},
 {"area": "CA", "trend": 8, "shown": "+8.0%"},
 {"area": "UT", "trend": 9, "shown": "+9.0%"},
 {"area": "CO", "trend": 8.5, "shown": "+8.5%"},
 {"area": "NE", "trend": 5, "shown": "+5.0%"},
 {"area": "MO", "trend": 6, "shown": "+6.0%"},
 {"area": "KY", "trend": 7, "shown": "+7.0%"},
 {"area": "WV", "trend": 6.5, "shown": "+6.5%"},
 {"area": "VA", "trend": 7, "shown": "+7.0%"},
 {"area": "MD", "trend": 7.5, "shown": "+7.5%"},
 {"area": "AZ", "trend": 9.5, "shown": "+9.5%"},
 {"area": "NM", "trend": 7, "shown": "+7.0%"},
 {"area": "KS", "trend": 5.5, "shown": "+5.5%"},
 {"area": "AR", "trend": 6.5, "shown": "+6.5%"},
 {"area": "TN", "trend": 7.5, "shown": "+7.5%"},
 {"area": "NC", "trend": 8, "shown": "+8.0%"},
 {"area": "SC", "trend": 8.5, "shown": "+8.5%"},
 {"area": "OK", "trend": 6, "shown": "+6.0%"},
 {"area": "LA", "trend": 7, "shown": "+7.0%"},
 {"area": "MS", "trend": 6.5, "shown": "+6.5%"},
 {"area": "AL", "trend": 7, "shown": "+7.0%"},
 {"area": "GA", "trend": 8.5, "shown": "+8.5%"},
 {"area": "HI", "trend": 4.5, "shown": "+4.5%"},
 {"area": "TX", "trend": 9, "shown": "+9.0%"},
 {"area": "FL", "trend": 9.5, "shown": "+9.5%"},
 {"area": "AK", "trend": 5.5, "shown": "+5.5%", "low_volume": 1},
 {"area": "VT", "trend": 3, "shown": "+3.0%", "low_volume": 1},
 {"area": "MT", "trend": 6, "shown": "+6.0%", "low_volume": 1},
 {"area": "ND", "trend": 4.5, "shown": "+4.5%", "low_volume": 1},
 {"area": "WY", "trend": 5, "shown": "+5.0%", "low_volume": 1},
 {"area": "SD", "trend": 4, "shown": "+4.0%", "low_volume": 1},
 {"area": "DE", "trend": 6, "shown": "+6.0%", "low_volume": 1},
 {"area": "DC", "trend": 6, "shown": "+6.0%", "low_volume": 1},
];

export const basisLine = "What is measured, the period and the basis; every state the same size, low-volume ones outlined. Sample values.";

export const notesText = `
- Plain SVG drawn by the item script. The 11 by 8 tile grid (Alaska and Hawaii apart, DC included) lives in the script: rows name a state by code or full name, never by position. A name that is not a state, or a state given twice, is listed under the map in place of being drawn.
- Tiles are square at any size; four shades of var(--blue) by opacity, with dark text on the three light shades and paper-coloured text on the darkest, so labels read in every theme with no halo.
- Hover or keyboard focus shows the full name, value and region. chosen-group dims the other regions and outlines the region edge; chosen-name outlines one tile and adds it to the panel. Same slots as the state map, so the two swap without re-wiring.
`;

export default (rows, h) => (el) => {
  const NS = "http://www.w3.org/2000/svg", W = el.clientWidth, H = el.clientHeight, T = h.theme;
  el.innerHTML = "";
  if (!W || !H) return;
  const S = {}, by = {}, got = {}, list = [], bad = [];
  [["AK", 0, 0, "Alaska"], ["ME", 10, 0, "Maine"], ["VT", 9, 1, "Vermont"], ["NH", 10, 1, "New Hampshire"], ["WA", 0, 2, "Washington"], ["ID", 1, 2, "Idaho"], ["MT", 2, 2, "Montana"], ["ND", 3, 2, "North Dakota"], ["MN", 4, 2, "Minnesota"], ["IL", 5, 2, "Illinois"], ["WI", 6, 2, "Wisconsin"], ["MI", 7, 2, "Michigan"], ["NY", 8, 2, "New York"], ["RI", 9, 2, "Rhode Island"], ["MA", 10, 2, "Massachusetts"], ["OR", 0, 3, "Oregon"], ["NV", 1, 3, "Nevada"], ["WY", 2, 3, "Wyoming"], ["SD", 3, 3, "South Dakota"], ["IA", 4, 3, "Iowa"], ["IN", 5, 3, "Indiana"], ["OH", 6, 3, "Ohio"], ["PA", 7, 3, "Pennsylvania"], ["NJ", 8, 3, "New Jersey"], ["CT", 9, 3, "Connecticut"], ["CA", 0, 4, "California"], ["UT", 1, 4, "Utah"], ["CO", 2, 4, "Colorado"], ["NE", 3, 4, "Nebraska"], ["MO", 4, 4, "Missouri"], ["KY", 5, 4, "Kentucky"], ["WV", 6, 4, "West Virginia"], ["VA", 7, 4, "Virginia"], ["MD", 8, 4, "Maryland"], ["DE", 9, 4, "Delaware"], ["AZ", 1, 5, "Arizona"], ["NM", 2, 5, "New Mexico"], ["KS", 3, 5, "Kansas"], ["AR", 4, 5, "Arkansas"], ["TN", 5, 5, "Tennessee"], ["NC", 6, 5, "North Carolina"], ["SC", 7, 5, "South Carolina"], ["DC", 8, 5, "District of Columbia"], ["OK", 3, 6, "Oklahoma"], ["LA", 4, 6, "Louisiana"], ["MS", 5, 6, "Mississippi"], ["AL", 6, 6, "Alabama"], ["GA", 7, 6, "Georgia"], ["HI", 0, 7, "Hawaii"], ["TX", 3, 7, "Texas"], ["FL", 8, 7, "Florida"]].forEach(([c, x, y, f]) => { const s = { c, x, y, f }; S[c] = by[c.toLowerCase()] = by[f.toLowerCase()] = s; });
  const key = v => (v == null ? null : by[String(v).trim().toLowerCase().replace(/\s+/g, " ")] || null);
  const low = v => (v == null ? "" : String(v).trim().toLowerCase());
  rows.forEach(r => {
    const s = key(r[name]);
    if (!s) { if (r[name] != null) bad.push(r[name] + " (not on the grid)"); return; }
    if (got[s.c]) return bad.push(s.c + " (twice, first kept)");
    list.push(got[s.c] = { s, v: typeof r[value] === "number" ? r[value] : null, l: r[label] == null ? null : String(r[label]), g: r[group] == null ? "" : String(r[group]), sm: !!r[small] });
  });
  const vals = list.filter(d => !d.sm && d.v != null);
  const cutText = h.first(rows, breaks);
  let cuts = String(cutText == null ? "" : cutText).split(/[\s;,|]+/).filter(Boolean).map(Number).filter(isFinite);
  if (cuts.length !== 3 && vals.length) {
    const nums = vals.map(d => d.v), lo = Math.min(...nums), raw = (Math.max(...nums) - lo) / 4 || 1, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const st = [1, 2, 2.5, 5, 10].map(m => m * mag).filter(x => x >= raw)[0], b = Math.floor(lo / st) * st;
    cuts = [1, 2, 3].map(i => +(b + i * st).toFixed(6));
  }
  const A = T.dark ? [0.22, 0.4, 0.62, 1] : [0.12, 0.3, 0.55, 1], step = v => { let k = 0; while (k < 3 && v >= cuts[k]) k++; return k; };
  const aff = ((list.filter(d => d.l)[0] || {}).l || "").match(/^([^\d+\-.]*)[+\-]?[\d.,]+(.*)$/) || ["", "", ""];
  const fmt = v => aff[1] + Number(v).toLocaleString("en-US", { maximumFractionDigits: 1 }) + aff[2];
  const shown = d => (d.l != null ? d.l : d.v == null ? "" : fmt(d.v));
  const pick = key(h.first(rows, chosen_name)), grp = low(h.first(rows, chosen_group)), inG = d => d && grp && low(d.g) === grp;
  const side = W >= 560, P = side ? Math.max(170, Math.min(240, W * 0.27)) : 0, MW = W - (side ? P + 24 : 0), MH = H - (side ? 0 : Math.min(96, H * 0.3)) - (bad.length ? 22 : 0);
  const p = Math.max(8, Math.floor(Math.min(MW / 11, MH / 8))), gap = Math.max(2, Math.round(p * 0.07)), t = p - gap, x0 = Math.max(0, (MW - p * 11) >> 1), y0 = Math.max(0, (MH - p * 8) >> 1);
  const mk = (tag, at, par) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); par.appendChild(n); return n; };
  const tx = (par, x, y, s, size, at) => { const n = mk("text", Object.assign({ x, y, "font-size": size, "font-family": T.bodyFont, fill: T.ink }, at || {}), par); n.textContent = s; return n; };
  const paint = (r, k) => {
    if (k >= 0) { r.setAttribute("fill", T.blue); r.setAttribute("fill-opacity", A[k]); }
    else if (k === -2) { r.setAttribute("fill", T.paper); r.setAttribute("stroke", T.muted); r.setAttribute("stroke-width", 1.5); r.setAttribute("stroke-dasharray", "4 3"); }
    else r.setAttribute("fill", T.track);
  };
  const svg = mk("svg", { width: W, height: H }, el), tip = document.createElement("div");
  tip.style.cssText = "position:absolute;display:none;pointer-events:none;z-index:5;white-space:nowrap;padding:6px 10px;font-size:13px;line-height:1.4;border:1px solid " + T.rule + ";background:" + T.paper + ";color:" + T.ink;
  tip.style.fontFamily = T.bodyFont; tip.style.borderRadius = T.radius || "2px";
  el.appendChild(tip);
  const show = (d, x, y) => {
    tip.innerHTML = "<b></b><span></span><br><span></span>";
    tip.children[0].textContent = d.s.f; tip.children[1].textContent = d.g ? " · " + d.g : "";
    tip.children[3].textContent = (d.v == null && d.l == null ? "No data" : h.title(value) + ": " + shown(d)) + (d.sm ? " (low volume, not shaded)" : "");
    tip.style.display = "block";
    tip.style.left = Math.max(0, x + 14 + tip.offsetWidth > W ? x - tip.offsetWidth - 14 : x + 14) + "px";
    tip.style.top = Math.max(0, Math.min(H - tip.offsetHeight, y - tip.offsetHeight - 8)) + "px";
  };
  const at = s => [x0 + s.x * p + gap / 2, y0 + s.y * p + gap / 2];
  let edge = "";
  Object.keys(S).forEach(c => {
    const s = S[c], d = got[c] || { s, v: null, l: null, g: "" }, q = at(s), k = d.sm ? -2 : d.v == null ? -1 : step(d.v);
    const g = mk("g", { class: "tile", tabindex: 0, role: "img", opacity: grp && !inG(d) ? 0.28 : 1, "aria-label": s.f + ", " + (shown(d) || "no data") + (d.g ? ", " + d.g : "") }, svg);
    paint(mk("rect", { class: "face", x: q[0], y: q[1], width: t, height: t, rx: Math.min(3, t / 10) }, g), k);
    const ink = k === 3 ? T.paper : k >= 0 ? T.ink : T.muted, big = Math.max(9, Math.min(15, t * 0.27)), mid = { "text-anchor": "middle", fill: ink, "pointer-events": "none" };
    if (t >= 20) tx(g, q[0] + t / 2, q[1] + t / 2 + (t >= 34 ? -2 : big * 0.35), c, big, Object.assign({ "font-weight": 700 }, mid));
    if (t >= 34) tx(g, q[0] + t / 2, q[1] + t / 2 + big * 0.95, shown(d), Math.max(8, Math.min(12, t * 0.21)), mid);
    g.addEventListener("mousemove", e => { const r = el.getBoundingClientRect(); show(d, e.clientX - r.left, e.clientY - r.top); });
    g.addEventListener("focus", () => show(d, q[0] + t, q[1]));
    g.onmouseleave = g.onblur = () => { tip.style.display = "none"; };
    if (inG(d)) {
      const L = x0 + s.x * p, U = y0 + s.y * p, nb = (dx, dy) => Object.keys(got).some(o => S[o].x === s.x + dx && S[o].y === s.y + dy && inG(got[o]));
      if (!nb(-1, 0)) edge += "M" + L + " " + U + "v" + p;
      if (!nb(1, 0)) edge += "M" + (L + p) + " " + U + "v" + p;
      if (!nb(0, -1)) edge += "M" + L + " " + U + "h" + p;
      if (!nb(0, 1)) edge += "M" + L + " " + (U + p) + "h" + p;
    }
  });
  if (edge) mk("path", { d: edge, fill: "none", stroke: T.navy, "stroke-width": 2, "stroke-linecap": "square", "pointer-events": "none" }, svg);
  if (pick) { const q = at(pick); mk("rect", { x: q[0] - 2, y: q[1] - 2, width: t + 4, height: t + 4, rx: 3, fill: "none", stroke: T.navy, "stroke-width": 3, "pointer-events": "none" }, svg); }
  if (bad.length) tx(svg, x0, H - 6, "Not drawn: " + bad.join(", "), 12, { fill: T.bad });
  vals.sort((a, b) => b.v - a.v);
  const facts = vals.length ? [["Highest", vals[0]], ["Lowest", vals[vals.length - 1]]] : [];
  if (pick && got[pick.c]) facts.unshift(["Chosen", got[pick.c]]);
  const keys = cuts.length === 3 ? [["Under " + fmt(cuts[0]), 0], [fmt(cuts[0]) + " to " + fmt(cuts[1]), 1], [fmt(cuts[1]) + " to " + fmt(cuts[2]), 2], [fmt(cuts[2]) + " or more", 3]] : [];
  if (list.some(d => d.sm)) keys.push(["Low volume, not shaded", -2]);
  if (list.length < 51) keys.push(["No data", -1]);
  const sw = (x, y, k) => paint(mk("rect", { x, y, width: 16, height: 12, rx: 2 }, svg), k);
  if (side) {
    const px = W - P;
    let y = Math.max(14, y0 + 8);
    tx(svg, px, y, h.title(value).toUpperCase(), 12, { fill: T.muted, "font-weight": 600, "letter-spacing": "0.08em" });
    y += 8;
    facts.forEach(f => { const n = tx(svg, px, y += 22, f[0] + " ", 14), b = mk("tspan", { "font-weight": 700, fill: T.navy }, n); b.textContent = (f[1].s.f.length > 15 ? f[1].s.c : f[1].s.f) + " " + shown(f[1]); });
    y += 18;
    keys.forEach(k => { sw(px, (y += 21) - 10, k[1]); tx(svg, px + 24, y, k[0], 12.5, { fill: T.muted }); });
  } else {
    const ky = MH + 16, cw = W / Math.max(1, Math.min(4, keys.length));
    keys.forEach((k, i) => { const x = (i % 4) * cw, yy = ky + (i >> 2) * 22; sw(x, yy - 10, k[1]); tx(svg, x + 22, yy, k[0], 12, { fill: T.muted }); });
    tx(svg, 0, ky + 46, facts.map(f => f[0] + " " + f[1].s.c + " " + shown(f[1])).join(" · "), 13);
  }
};
