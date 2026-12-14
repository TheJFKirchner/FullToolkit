// Draws a library chart: a pasted function (rows, h) => what the library item returns. An ECharts option is drawn here with
// the theme's colours (var(--x) resolved), number formats, the shared tooltip and a hidden table for screen readers (the library
// runtime's prepare and describe). A draw function (D3, Chart.js, hand-made SVG) or HTML is drawn by the library runtime
// (ItemHost.drawVisual), redrawn on resize. An item's own css and animation script come with its block (tool/visual-blocks.js).
// <Chart option={chart} rows={data.rows} />   part: the name after the section id in its DOM id (default "chart").
import { useEffect, useRef, useState } from "react";
import { ItemHost, core, echarts } from "./runtime.js";
import { animate, headerText } from "./visual.js";

let themed = false;
function themeName() {
  if (!themed) { echarts.registerTheme("dash", ItemHost.theme()); themed = true; }
  return "dash";
}

/* A line with one point (one period chosen) would draw nothing: its point is shown and labelled in the value axis's format,
   and a one-category axis puts that point in the middle. Every chart, whatever the pasted function says. */
function lonePoints(o) {
  const val = (d) => (d && typeof d === "object" && !Array.isArray(d) ? d.value : d);
  const axes = [].concat(o.yAxis || [], o.xAxis || []);
  const valueFmt = (axes.find((a) => a && a.type === "value" && a.axisLabel && a.axisLabel.formatter) || {}).axisLabel;
  [].concat(o.series || []).forEach((s) => {
    if (!s || s.type !== "line" || !Array.isArray(s.data)) return;
    if (s.data.filter((d) => val(d) != null && val(d) !== "-").length !== 1) return;
    s.showSymbol = true;
    s.symbolSize = s.symbolSize || 10;
    s.label = Object.assign({ position: "top" }, s.label || {}, { show: true });
    if (!s.label.formatter && valueFmt) s.label.formatter = valueFmt.formatter;
  });
  const lone = axes.some((a) => a && a.type === "category" && Array.isArray(a.data) && a.data.length === 1);
  axes.forEach((a) => {
    if (lone && a && a.type === "category") a.boundaryGap = true;
    if (lone && a && a.type === "value" && a.max == null) a.boundaryGap = [0, "25%"];   /* room above the point for its label */
  });
}

/* what a failure says when the cause is a drawing library the page does not carry */
function plain(msg) {
  const m = /^(d3|Chart|Plotly|vegaEmbed|vega) is not defined/.exec(msg || "");
  if (!m) return msg;
  const name = { d3: "D3", Chart: "Chart.js", Plotly: "Plotly", vegaEmbed: "Vega-Lite", vega: "Vega-Lite" }[m[1]];
  return /D3|Chart\.js/.test(name)
    ? `${msg}: this chart is drawn with ${name}; keep it in its own block, const <name> = (() => { ... })();, so the page packs ${name} in`
    : `this chart is drawn with ${name}, which reports, decks and dashboards do not carry (they draw ECharts, D3, Chart.js, SVG and HTML): choose another chart`;
}

export function Chart({ option, rows, part, height }) {
  const box = useRef(null);
  const holder = useRef(null);
  const wrap = useRef(null);
  const [failed, setFailed] = useState(null);
  const extras = typeof option === "function" && (option.css || option.motionJs);
  useEffect(() => {
    const el = box.current;
    let chart = null, kind = null, stop = () => {}, t = null;
    el.removeAttribute("data-drawn");
    el.removeAttribute("data-failed");
    const list = Array.isArray(rows) ? rows : [];
    try {
      if (typeof option !== "function") throw new Error("option is not a function: paste the library chart's (rows, h) => ({ ... }) and pass it as option={...}");
      if (option.missing) throw new Error(plain(option.missing === "Plotly" ? "Plotly is not defined" : "vegaEmbed is not defined"));
      if (wrap.current) ItemHost.boxCss(wrap.current, option.css || "");
      const o = option(list, core.helpers(ItemHost.drawTheme(el)));
      kind = core.kindOf(o instanceof core.Html ? o.s : o);
      if (kind === "option") {
        lonePoints(o);
        el._holder = holder.current;
        ItemHost.prepare(o, el);
        chart = echarts.init(holder.current, themeName(), { renderer: "svg" });
        chart.setOption(o);
        el._chart = chart;
        ItemHost.describe(el, o);
      } else if (kind === "draw" || kind === "html") {
        holder.current.style.display = "none";
        if (kind === "html") el.style.height = "auto";
        if (el._holder === holder.current) { el._holder = null; el._holderKind = null; }   /* the runtime makes its own holder */
        el.setAttribute("data-visual", "");
        const r = ItemHost.drawVisual(el, option, { rows: list });
        const bad = el.querySelector(":scope > .visual-failed");
        if (bad || (r && r.error)) {
          const msg = (r && r.error) || bad.textContent.replace(/^This chart failed: /, "");
          if (bad) { bad.remove(); el._holder = null; el._holderKind = null; }   /* said once, below */
          throw new Error(plain(msg));
        }
      } else throw new Error("the chart function returned no ECharts option, draw function or HTML");
      if (option.motionJs || option.css) {
        el._files = { rows: list };
        let s = el.querySelector(':scope > script[type="text/x-visual"]');
        if (!s) { s = document.createElement("script"); s.type = "text/x-visual"; el.appendChild(s); }
        s.textContent = headerText(option);
        if (wrap.current) stop = animate(wrap.current, el, option);
      }
      el.setAttribute("data-drawn", "");
      setFailed(null);
    } catch (e) {
      el.setAttribute("data-failed", e.message);
      setFailed(e.message);
    }
    /* resize: an ECharts chart resizes; a drawing is drawn again at the new size (the runtime redraws it on a theme change) */
    const ro = new ResizeObserver(() => {
      if (chart && !chart.isDisposed()) chart.resize();
      else if (kind === "draw" && el._fn) { clearTimeout(t); t = setTimeout(() => ItemHost.drawVisual(el), 60); }
    });
    ro.observe(el);
    return () => {
      ro.disconnect(); clearTimeout(t); stop();
      if (chart && !chart.isDisposed()) chart.dispose();
      el._chart = null;
      if (el._holder && el._holder !== holder.current) { el._holder.remove(); el._holder = null; el._holderKind = null; }
      el._fn = null;
      el.removeAttribute("data-visual");
      el.style.height = height || "";
      if (holder.current) holder.current.style.display = "";
    };
  }, [option, rows]);
  const chartBox = (
    <div className="chart" ref={box} data-kind="chart" data-part-name={part} style={height ? { height } : undefined}>
      <div ref={holder} style={{ position: "absolute", inset: 0 }} />
      {failed ? <div className="chart-failed">This chart failed: {failed}</div> : null}
    </div>
  );
  /* an item with its own css or animation: a wrapper that takes no room of its own, holding the box and what the script adds */
  return extras ? <div ref={wrap} className="chart-item" style={{ display: "contents" }}>{chartBox}</div> : chartBox;
}
