// Draws a library chart: a pasted option function (rows, h) => ECharts option, with the theme's colours (var(--x) resolved),
// number formats, the shared tooltip and a hidden table for screen readers (the library runtime's prepare and describe).
// <Chart option={chart} rows={data.rows} />   part: the name after the section id in its DOM id (default "chart").
import { useEffect, useRef, useState } from "react";
import { ItemHost, core, echarts } from "./runtime.js";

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

export function Chart({ option, rows, part, height }) {
  const box = useRef(null);
  const holder = useRef(null);
  const [failed, setFailed] = useState(null);
  useEffect(() => {
    const el = box.current;
    let chart = null;
    el.removeAttribute("data-drawn");
    el.removeAttribute("data-failed");
    try {
      if (typeof option !== "function") throw new Error("option is not a function: paste the library chart's (rows, h) => ({ ... }) and pass it as option={...}");
      const o = option(Array.isArray(rows) ? rows : [], core.helpers(ItemHost.drawTheme(el)));
      if (!o || typeof o !== "object") throw new Error("the option function returned no ECharts option");
      lonePoints(o);
      el._holder = holder.current;
      ItemHost.prepare(o, el);
      chart = echarts.init(holder.current, themeName(), { renderer: "svg" });
      chart.setOption(o);
      el._chart = chart;
      ItemHost.describe(el, o);
      el.setAttribute("data-drawn", "");
      setFailed(null);
    } catch (e) {
      el.setAttribute("data-failed", e.message);
      setFailed(e.message);
    }
    const ro = new ResizeObserver(() => chart && !chart.isDisposed() && chart.resize());
    ro.observe(el);
    return () => { ro.disconnect(); if (chart && !chart.isDisposed()) chart.dispose(); el._chart = null; };
  }, [option, rows]);
  return (
    <div className="chart" ref={box} data-kind="chart" data-part-name={part} style={height ? { height } : undefined}>
      <div ref={holder} style={{ position: "absolute", inset: 0 }} />
      {failed ? <div className="chart-failed">This chart failed: {failed}</div> : null}
    </div>
  );
}
