// CT-38 dot-swarm, copied from the design library. Edit freely.
// Use for showing how single values spread within and across a few groups (cost per member by unit, scores by team): every value is a dot in its group's lane, with each lane's median marked and an optional reference line.
// data: label (text, one); value (number, one); group (text, optional); median (number, optional); target (figure, optional)
// recipe: median: each group's median value, written on every row of the group
// loads: https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js
// from: design-library
const file   = "sample";
const label  = "item";
const value  = "value";
const group  = "group";    // one lane per group; null: one lane
const median = "median";   // each lane's median, the same on every row of the lane; null: no median marks
const target = "target";   // a figure: its first value draws the reference line; null draws none
const format = "short";

/* One lane per group, each value a dot placed by a short force layout so no two dots overlap; a solid tick marks each
   lane's median (a column: Python works it out); a dashed line the reference. Hover a dot for its label and value. */

export const css = `
.key i.ink { border-top-color: var(--ink); }
`;

export const sample = [
 {"item": "Item 1", "value": 44, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 2", "value": 47, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 3", "value": 49, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 4", "value": 50, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 5", "value": 52, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 6", "value": 53, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 7", "value": 54, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 8", "value": 55, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 9", "value": 55, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 10", "value": 56, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 11", "value": 57, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 12", "value": 58, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 13", "value": 60, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 14", "value": 61, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 15", "value": 64, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 16", "value": 68, "group": "Group A", "median": 55, "target": 60},
 {"item": "Item 17", "value": 52, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 18", "value": 58, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 19", "value": 61, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 20", "value": 63, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 21", "value": 64, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 22", "value": 65, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 23", "value": 66, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 24", "value": 67, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 25", "value": 67, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 26", "value": 68, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 27", "value": 69, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 28", "value": 70, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 29", "value": 72, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 30", "value": 74, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 31", "value": 79, "group": "Group B", "median": 67, "target": 60},
 {"item": "Item 32", "value": 36, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 33", "value": 40, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 34", "value": 42, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 35", "value": 44, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 36", "value": 45, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 37", "value": 46, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 38", "value": 47, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 39", "value": 47, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 40", "value": 48, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 41", "value": 49, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 42", "value": 50, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 43", "value": 52, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 44", "value": 55, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 45", "value": 58, "group": "Group C", "median": 47, "target": 60},
 {"item": "Item 46", "value": 71, "group": "Group C", "median": 47, "target": 60},
];

export const keyHtml = `
<div class="key"><span><i class="ink"></i>Median of the group</span><span><i class="dash mid"></i>Reference</span></div>
`;

export const basisLine = "One dot per item; what is measured, the period and the basis. Sample values.";

export const wrapHtml = {
  before: "<h2>Heading: what each dot is, the measure, the period</h2>",
};

export default (rows, h) => (el) => {
  const W = el.clientWidth, H = el.clientHeight, t = h.theme, f = v => h.format(v, format);
  const list = rows.filter(r => typeof r[value] === "number");
  if (!W || !H || !list.length) return;
  const laneOf = r => (group == null || r[group] == null ? "" : String(r[group]));
  const lanes = group == null ? [""] : h.unique(list, group).map(String);
  if (list.some(r => laneOf(r) === "") && lanes.indexOf("") === -1) lanes.push("");
  const named = lanes.length > 1 || lanes[0] !== "";
  const ref = h.first(rows, target);
  const m = { top: ref != null ? 28 : 12, right: 28, bottom: 34, left: named ? Math.min(200, 22 + d3.max(lanes, g => g.length) * 8) : 20 };
  const laneH = (H - m.top - m.bottom) / lanes.length;
  let lo = d3.min(list, r => r[value]), hi = d3.max(list, r => r[value]);
  if (ref != null) { lo = Math.min(lo, ref); hi = Math.max(hi, ref); }
  if (lo === hi) { lo -= 1; hi += 1; }
  const x = d3.scaleLinear().domain([lo, hi]).nice(6).range([m.left, W - m.right]), ticks = x.ticks(6);
  const svg = d3.select(el).append("svg").attr("width", W).attr("height", H).attr("font-family", t.bodyFont);
  svg.append("g").selectAll("line").data(ticks).join("line")
    .attr("x1", x).attr("x2", x).attr("y1", m.top).attr("y2", H - m.bottom).attr("stroke", t.chartGrid);
  const ax = svg.append("g").attr("transform", `translate(0,${H - m.bottom})`)
    .call(d3.axisBottom(x).tickValues(ticks).tickSize(0).tickPadding(10).tickFormat(f)).attr("font-family", t.bodyFont);
  ax.select(".domain").attr("stroke", t.rule);
  ax.selectAll("text").attr("fill", t.muted).attr("font-size", 13);
  lanes.forEach((g, i) => {
    const top = m.top + laneH * i, cy = top + laneH / 2, colour = named ? t.series[i % t.series.length] : t.blue;
    const inLane = list.filter(r => laneOf(r) === g), pts = inLane.map(r => ({ r, x: x(r[value]), y: cy }));
    const rr = Math.max(2.5, Math.min(8, Math.sqrt(laneH * 0.8 * (W - m.left - m.right) / (pts.length * 5.5))));
    const sim = d3.forceSimulation(pts).stop()
      .force("x", d3.forceX(p => x(p.r[value])).strength(1))
      .force("y", d3.forceY(cy).strength(0.06))
      .force("c", d3.forceCollide(rr + 0.75));
    for (let k = 0; k < 180; k++) sim.tick();
    if (i) svg.append("line").attr("x1", m.left).attr("x2", W - m.right).attr("y1", top).attr("y2", top).attr("stroke", t.rule);
    if (named) svg.append("text").attr("x", m.left - 16).attr("y", cy).attr("dy", "0.35em").attr("text-anchor", "end")
      .attr("fill", t.ink).attr("font-size", 14).attr("font-weight", 600).text(g);
    svg.append("g").selectAll("circle").data(pts).join("circle")
      .attr("cx", p => Math.max(m.left + rr, Math.min(W - m.right - rr, p.x)))
      .attr("cy", p => Math.max(top + rr + 2, Math.min(top + laneH - rr - 2, p.y)))
      .attr("r", rr).attr("fill", colour).attr("stroke", t.paper).attr("stroke-width", 1)
      .append("title").text(p => (p.r[label] != null ? p.r[label] + ": " : "") + f(p.r[value]));
    const med = h.first(inLane, median), half = Math.min(laneH * 0.42, 60);
    if (med == null) return;
    svg.append("line").attr("x1", x(med)).attr("x2", x(med)).attr("y1", cy - half).attr("y2", cy + half)
      .attr("stroke", t.ink).attr("stroke-width", 2.5).append("title").text(f(med));
    svg.append("text").attr("x", x(med) + 6).attr("y", cy - half + 4).attr("dy", "0.7em").attr("fill", t.ink)
      .attr("font-size", 13).attr("font-weight", 600).text(f(med));
  });
  if (ref != null) {
    svg.append("line").attr("x1", x(ref)).attr("x2", x(ref)).attr("y1", m.top - 6).attr("y2", H - m.bottom)
      .attr("stroke", t.muted).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4");
    svg.append("text").attr("x", x(ref)).attr("y", m.top - 12).attr("text-anchor", "middle").attr("fill", t.muted)
      .attr("font-size", 13).attr("font-weight", 600).text(f(ref));
  }
};
