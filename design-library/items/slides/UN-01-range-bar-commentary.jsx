// UN-01 range-bar-commentary, copied from the design library (the deck's JSX form). Edit freely.
// Use for where a figure sits in its range of reasonable values: the range bar across the top, under it bullets and the so-what.
// data: the chart's row (the range-bar chart: paste its block and draw it with <Chart>); the bullets' figures as <Fig>
// Copy RangeCommentary into a slide file: <RangeCommentary chart={<Chart option={range} rows={data.rows} />}> words </RangeCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart } from "../../tool/index.js";

function RangeCommentary({ chart, children }) {
  return (
    <Body>
      <div data-layout="UN-01" style={{ flex: 1, display: "grid", gridTemplateRows: "5fr 4fr", gap: 16, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>{chart}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

// CT-11 range-bar, copied from the design library. Edit freely.
const rangeBar = (() => {
  // Use for showing where a selected figure sits within a reasonable range and how wide the uncertainty is; draws one grey bar from low to high on a value axis, the central estimate as a dashed line and the selected estimate as a solid blue line.
  // data: label (text, one); low (number, one); range (number, one); central (figure, optional); selected (figure, optional); over (figure, optional)
  const label       = "group";
  const low         = "low";
  const range       = "range";
  const central     = "central_estimate";   // a figure: a dashed line; null draws none
  const selected    = "carried";            // a figure: a solid blue line; null draws none
  const over        = null;                 // a figure: selected against central, a fraction (0.024), shown after the selected label; null: none
  const format      = "${v}m";
  const over_format = "+.1%";

  return (rows, h) => {
    const cen = h.first(rows, central), sel = h.first(rows, selected), ov = h.first(rows, over);
    const lo = Math.min(...rows.map(r => r[low])), hi = Math.max(...rows.map(r => r[low] + r[range]));   // only places the axis ends
    const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw);
    const end = (x, y, position, text) => ({ coord: [x, y], label: { position, distance: 10, formatter: text } });
    return {
      grid:  { left: 30, right: 30, top: 56, bottom: 60, containLabel: true },
      xAxis: { type: "value", min: Math.floor((lo - (hi - lo) * 0.4) / step) * step, max: Math.ceil((hi + (hi - lo) * 0.35) / step) * step, interval: step,
        axisLabel: { formatter: h.fmt(format) },
        name: "Reserve at 30 September 2026 ($m)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
      yAxis: { type: "category", data: rows.map(r => r[label]), show: false },
      series: [
        { type: "bar", stack: "range", silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[low]) },
        { type: "bar", stack: "range", name: h.title(range), barWidth: 46, itemStyle: { color: "var(--chart-muted)" }, data: rows.map(r => r[range]),
          markPoint: { silent: true, symbol: "rect", symbolSize: 1, itemStyle: { color: "transparent" }, label: { show: true, fontSize: 16, color: "var(--muted)" },
            data: [
              ...rows.map(r => end(r[low], r[label], "left", "Low\n" + h.format(r[low], format))),
              ...rows.map(r => end(r[low] + r[range], r[label], "right", "High\n" + h.format(r[low] + r[range], format))),
              cen == null ? null : { coord: [cen, rows[0][label]], label: { position: "bottom", distance: 40, formatter: h.title(central) + " " + h.format(cen, format),
                color: "var(--muted)", backgroundColor: "var(--paper)", padding: [2, 6] } },
            ].filter(Boolean) },
          markLine: { symbol: "none", silent: true, data: [
            cen == null ? null : { xAxis: cen, lineStyle: { color: "var(--muted)", type: "dashed", width: 2 }, label: { show: false } },
            sel == null ? null : { xAxis: sel, lineStyle: { color: "var(--blue)", type: "solid", width: 4 },
              label: { position: "end", color: "var(--blue)", fontWeight: 600, fontSize: 17,
                formatter: h.title(selected) + " " + h.format(sel, format) + (ov == null ? "" : " (" + h.format(ov, over_format) + " over " + h.title(central).toLowerCase() + ")") } },
          ].filter(Boolean) } },
      ],
    };
  };
})();

export const sample = [
 {"group": "Range", "low": 1130, "range": 200, "central_estimate": 1212, "carried": 1248, "over": null},
];

export default function Preview() {
  return (
    <Slide layout="UN-01">
      <Kicker>Reserve position</Kicker>
      <Headline>The carried reserve sits in the upper half of the range of reasonable estimates</Headline>
      <RangeCommentary chart={<Chart option={rangeBar} rows={sample} />}>
        <Bullets>
          <li>The range runs from 7% below the central estimate to 10% above it.</li>
          <li>It is wider on the high side because liability claims can keep growing for years after they are reported.</li>
          <li>The carried reserve is $82m below the high end and $118m above the low end.</li>
        </Bullets>
        <Text className="so-what">If the central estimate rises by more than $36m, the margin becomes a shortfall.</Text>
      </RangeCommentary>
      <Footnote>Range of reasonable estimates: the span of results from actuarial methods and assumptions we consider reasonable. $ millions, net of reinsurance, at 30 September 2026. Sample values.</Footnote>
    </Slide>
  );
}
