// CT-39 radar-profile, copied from the design library. Edit freely.
// Use for comparing the profile of one or two groups across five to eight measures on a common scale (scores, ratings, indexed results): one spoke per measure, one outline per group, the first outline leading.
// data: axis (text, one); value (number, one or more)
// loads: https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js
// from: design-library
const file   = "sample";
const axis   = "spoke";
const value  = ["group_a", "group_b"];
const format = "short";

/* Drawn with Chart.js on a canvas: one spoke per row, one outline per value column; the first column leads (stronger
   fill and line), the rest sit lighter. The legend names each column. Hover a spoke for every outline's value on it. */

export const sample = [
 {"spoke": "Measure A", "group_a": 80, "group_b": 60},
 {"spoke": "Measure B", "group_a": 65, "group_b": 75},
 {"spoke": "Measure C", "group_a": 90, "group_b": 55},
 {"spoke": "Measure D", "group_a": 50, "group_b": 70},
 {"spoke": "Measure E", "group_a": 70, "group_b": 85},
 {"spoke": "Measure F", "group_a": 60, "group_b": 45},
];

export const basisLine = "Each spoke one measure on the same scale; the period and the basis. Sample values.";

export const wrapHtml = {
  before: "<h2>Heading: the groups compared, the measures, the scale</h2>",
};

export default (rows, h) => (el) => {
  const t = h.theme, f = v => h.format(v, format);
  const list = rows.filter(r => r[axis] != null);
  if (!list.length || !el.clientWidth || !el.clientHeight) return;
  const tint = (c, a) => (/^#[0-9a-f]{6}$/i.test(c) ? c + Math.round(a * 255).toString(16).padStart(2, "0") : c);   // a theme colour with transparency
  const sets = value.map((c, i) => {
    const col = t.series[i % t.series.length];
    return {
      label: h.title(c), data: list.map(r => r[c]), fill: true,
      borderColor: col, backgroundColor: tint(col, i ? 0.07 : 0.18), borderWidth: i ? 2 : 3,
      pointRadius: 3.5, pointHoverRadius: 5, pointHitRadius: 8, pointBackgroundColor: col, pointBorderColor: t.paper, pointBorderWidth: 1.5,
    };
  });
  const canvas = document.createElement("canvas"), small = { family: t.bodyFont, size: 13 };
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", list.map(r => r[axis] + ": " + value.map(c => f(r[c])).join(", ")).join("; "));
  el.appendChild(canvas);
  // hover readout as HTML (not drawn on the canvas): the spoke, then every outline's value on it
  const tip = document.createElement("div");
  tip.style.cssText = "position:absolute;display:none;pointer-events:none;z-index:5;white-space:nowrap;padding:6px 10px;font-size:13px;line-height:1.4;border:1px solid " + t.rule + ";background:" + t.paper + ";color:" + t.ink;
  tip.style.fontFamily = t.bodyFont; tip.style.borderRadius = t.radius || "2px";
  el.appendChild(tip);
  const readout = ctx => {
    const tt = ctx.tooltip, p = tt.dataPoints && tt.dataPoints[0];
    if (!tt.opacity || !p) { tip.style.display = "none"; return; }
    tip.textContent = "";
    const b = document.createElement("b"); b.textContent = String(list[p.dataIndex][axis]); tip.appendChild(b);
    sets.forEach(s => {
      tip.appendChild(document.createElement("br"));
      tip.appendChild(document.createTextNode(s.label + ": " + f(s.data[p.dataIndex])));
    });
    tip.style.display = "block";
    const w = tip.offsetWidth, hh = tip.offsetHeight;
    tip.style.left = Math.max(0, tt.caretX + 14 + w > el.clientWidth ? tt.caretX - w - 14 : tt.caretX + 14) + "px";
    tip.style.top = Math.max(0, Math.min(el.clientHeight - hh, tt.caretY - hh - 8)) + "px";
  };
  const ch = new Chart(canvas, {
    type: "radar",
    data: { labels: list.map(r => String(r[axis])), datasets: sets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, layout: { padding: 6 }, events: ["click"],
      scales: {
        r: {
          beginAtZero: true, grid: { color: t.chartGrid }, angleLines: { color: t.rule },
          pointLabels: { color: t.ink, padding: 12, font: { family: t.bodyFont, size: 14, weight: 600 } },
          ticks: { color: t.muted, font: small, backdropColor: "transparent", maxTicksLimit: 5, callback: v => f(v) },
        },
      },
      plugins: {
        legend: { display: value.length > 1, position: "bottom", labels: { color: t.ink, font: { family: t.bodyFont, size: 14 }, boxWidth: 14, boxHeight: 14, padding: 18 } },
        tooltip: { enabled: false, external: readout },
      },
    },
  });
  // the mouse read here, at once and in the canvas's own pixels: Chart.js waits for the next frame and misplaces a pointer on a
  // scaled page (a deck's slides are scaled to the screen)
  canvas.addEventListener("mousemove", e => {
    const r = canvas.getBoundingClientRect(), k = canvas.offsetWidth ? r.width / canvas.offsetWidth : 1;
    const at = { type: "mousemove", native: e, x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    const hit = ch.getElementsAtEventForMode(at, "nearest", { intersect: true }, false);
    ch.setActiveElements(hit); ch.tooltip.setActiveElements(hit, { x: at.x, y: at.y }); ch.update("none");
  });
  canvas.addEventListener("mouseleave", () => { ch.setActiveElements([]); ch.tooltip.setActiveElements([], { x: 0, y: 0 }); ch.update("none"); });
};
