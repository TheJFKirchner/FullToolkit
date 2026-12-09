// CT-40 waffle-share, copied from the design library. Edit freely.
// Use for showing how one whole splits into a few parts (members by plan type, spend by category) so each share reads as a count of 100 squares: a 10 by 10 grid filled part by part, largest first, with a legend giving each share.
// data: label (text, one); value (number, one)
// recipe: value: each part's share of the whole as a fraction (0.45 shows 45%), one row per part, largest first, small parts already grouped as All other
// from: design-library
const file   = "sample";
const label  = "group";
const value  = "value";
const format = ".0%";

/* Plain SVG: a 10 by 10 grid of squares, one square a percent of the whole, filled column by column in row order (largest
   first). The squares are counted from the shares and rounded to add to 100 (largest remainder). Hover a square for its part. */

export const sample = [
 {"group": "Group A", "value": 0.45},
 {"group": "Group B", "value": 0.3},
 {"group": "Group C", "value": 0.15},
 {"group": "Group D", "value": 0.1},
];

export const basisLine = "Each square one percent of the total; what is counted, the period and the basis. Sample values.";

export const wrapHtml = {
  before: "<h2>Heading: the whole, how it splits, the period</h2>",
};

export default (rows, h) => (el) => {
  const NS = "http://www.w3.org/2000/svg", W = el.clientWidth, H = el.clientHeight, t = h.theme;
  el.innerHTML = "";
  const parts = rows.filter(r => typeof r[value] === "number" && r[value] > 0).map(r => ({ label: r[label] == null ? "" : String(r[label]), value: r[value] }));
  if (!W || !H || !parts.length) return;
  const total = parts.reduce((s, p) => s + p.value, 0);
  parts.forEach(p => { p.exact = p.value / total * 100; p.n = Math.floor(p.exact); });
  const short = 100 - parts.reduce((s, p) => s + p.n, 0);
  parts.slice().sort((a, b) => (b.exact - b.n) - (a.exact - a.n)).slice(0, short).forEach(p => { p.n += 1; });
  const make = (tag, at, parent) => {
    const n = document.createElementNS(NS, tag);
    Object.keys(at).forEach(k => n.setAttribute(k, at[k]));
    parent.appendChild(n);
    return n;
  };
  const tip = (node, text) => { make("title", {}, node).textContent = text; };
  const svg = make("svg", { width: W, height: H, role: "img", "aria-label": parts.map(p => p.label + " " + h.format(p.value, format)).join(", ") }, el);
  const legendW = Math.max(180, Math.min(340, W * 0.4)), side = Math.max(60, Math.min(H - 8, W - legendW - 48));
  const gap = Math.max(2, side / 80), cell = (side - gap * 9) / 10;
  const x0 = Math.max(0, (W - legendW - 48 - side) / 2), y0 = (H - side) / 2;
  let k = 0;
  parts.forEach((p, i) => {
    p.colour = /^all other/i.test(p.label) ? t.chartMuted : t.series[i % t.series.length];
    const g = make("g", { fill: p.colour }, svg);
    tip(g, p.label + ": " + h.format(p.value, format));
    for (let j = 0; j < p.n; j++, k++) {
      make("rect", { x: x0 + Math.floor(k / 10) * (cell + gap), y: y0 + (k % 10) * (cell + gap), width: cell, height: cell, rx: Math.min(2, cell / 6) }, g);
    }
  });
  const lx = x0 + side + 48, rowH = Math.min(54, side / (parts.length + 1)), ly = y0 + (side - rowH * (parts.length + 1)) / 2;
  const room = Math.max(6, Math.floor((legendW - 90) / 8));
  make("text", { x: lx, y: ly + rowH / 2, dy: "0.35em", fill: t.muted, "font-size": 13, "font-weight": 600, "font-family": t.bodyFont, "letter-spacing": "0.06em" }, svg)
    .textContent = h.title(value).toUpperCase() + " · SHARE OF TOTAL";
  parts.forEach((p, i) => {
    const top = ly + rowH * (i + 1), y = top + rowH / 2;
    make("line", { x1: lx, x2: lx + legendW, y1: top, y2: top, stroke: t.rule }, svg);
    make("rect", { x: lx, y: y - 8, width: 16, height: 16, rx: 2, fill: p.colour }, svg);
    const name = make("text", { x: lx + 28, y, dy: "0.35em", fill: t.ink, "font-size": 15, "font-family": t.bodyFont }, svg);
    name.textContent = p.label.length > room ? p.label.slice(0, room - 1) + "…" : p.label;
    tip(name, p.label);
    make("text", { x: lx + legendW, y, dy: "0.35em", "text-anchor": "end", fill: t.ink, "font-size": 20, "font-weight": t.headingWeight || 600, "font-family": t.headingFont }, svg).textContent = h.format(p.value, format);
  });
};
