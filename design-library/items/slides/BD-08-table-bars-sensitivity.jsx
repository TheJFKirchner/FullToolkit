// BD-08 table-bars-sensitivity, copied from the design library (the deck's JSX form). Edit freely.
// Use for how a result moves with one assumption: a small table and two bullets on the left, a titled bar chart of the same cases on the right.
// data: the table's rows (library table TB-09, pasted as PlainTable); the chart's rows (library chart CT-44, highlight bars: paste its block and draw it with <Chart>)
// Copy SensitivityPair and PlainTable into a slide file: <SensitivityPair table={<PlainTable rows={data.table} ... />} title="..." chart={<Chart option={bars} rows={data.rows} />}> bullets </SensitivityPair>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig, format as formatValue, title as titleOf } from "../../tool/index.js";

function SensitivityPair({ table, title, chart, children }) {
  return (
    <Body>
      <div data-layout="BD-08" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 24, minWidth: 0 }}>
          {table}
          <div className="commentary">{children}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 }}>
          <div className="commentary" style={{ flex: "none" }}><Text className="commentary-title">{title}</Text></div>
          {chart}
        </div>
      </div>
    </Body>
  );
}

// library table TB-09 plain-table, pasted
function PlainTable({ rows, title = "Heading: what the table shows", caption = "Caption: the measure and the period", label = "group", value = ["measure_a", "measure_b"], fmt = ",", heads = {}, csv = "table" }) {
  const head = (c) => heads[c] || titleOf(c);
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-09">
      <h2 className="lib-card-label"><span>{title}</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      {caption ? <p className="cap">{caption}</p> : null}
      <table className="lib-table">
        <thead><tr><th className="left">{head(label)}</th>{value.map((c) => <th key={c}>{head(c)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}><td className="left">{r[label]}</td>{value.map((c) => <td key={c}>{formatValue(r[c], fmt, c)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const sample = [
 {"group": "4.0%", "measure_a": 0.052, "flag": 0},
 {"group": "5.0%", "measure_a": 0.077, "flag": 0},
 {"group": "6.0%", "measure_a": 0.103, "flag": 1},
 {"group": "7.0%", "measure_a": 0.13, "flag": 0},
];

export const tableRows = [
 {"trend": "4.0%", "premium_change": 20},
 {"trend": "5.0%", "premium_change": 30},
 {"trend": "6.0%", "premium_change": 40},
 {"trend": "7.0%", "premium_change": 50},
];

// library chart CT-44 highlight-bars, pasted
const label     = "group";
const value     = "measure_a";
const highlight = "flag";      // 1 marks the bars that stand out, 0 the rest; null: none
const reference = null;    // a figure: its first value draws a dashed line, named by its column; null: none
const format    = "+.1%";

const bars = (rows, h) => {
  const ref = h.first(rows, reference);
  /* value labels turn upright when the bars are many or the labels long, so they never overlap (3 to 30 bars); the axis leaves
     room above and below the bars for them */
  const longest = Math.max(1, ...rows.map(r => String(h.format(r[value], format)).length));
  const upright = rows.length * (longest * 7 + 10) > 400, gap = upright ? "30%" : "12%";
  return {
    grid:  { left: 8, right: ref == null ? 24 : 150, top: 36, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[label]) },
    yAxis: { type: "value", show: false, boundaryGap: [rows.some(r => r[value] < 0) ? gap : 0, gap] },
    series: [{
      type: "bar", name: h.title(value), barWidth: "56%",
      label: upright ? { show: true, position: "top", rotate: 90, align: "left", verticalAlign: "middle", distance: 4, fontSize: 11, fontWeight: 600, formatter: h.fmt(format) }
        : { show: true, position: "top", fontWeight: 600, formatter: h.fmt(format) },
      labelLayout: { hideOverlap: true },
      data: rows.map(r => ({ value: r[value],
        itemStyle: { color: highlight && r[highlight] ? "var(--blue)" : "var(--chart-muted)" },
        label: { position: r[value] < 0 ? "bottom" : "top", align: upright ? (r[value] < 0 ? "right" : "left") : undefined, color: highlight && r[highlight] ? "var(--blue)" : "var(--ink)" } })),
      markLine: ref == null ? undefined : { symbol: "none", silent: true,
        lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
        label: { position: "end", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, format) },
        data: [{ yAxis: ref }] },
    }],
  };
};

export default function Preview() {
  return (
    <Slide layout="BD-08">
      <Kicker>Sensitivity</Kicker>
      <Headline>Each point of trend moves the indication by about 2.6 points, or <Fig v={10000000} f="$short" /></Headline>
      <SensitivityPair
        table={<PlainTable rows={tableRows} title="Premium change by trend" caption="Indication applied to $420M of annual premium" label="trend" value={["premium_change"]} fmt="+${v}M" heads={{ trend: "Trend", premium_change: "Premium change" }} csv="sensitivity" />}
        title="Indicated rate change by trend selection"
        chart={<Chart option={bars} rows={sample} />}>
        <Bullets>
          <li>The 4.0% in current rates sits below every fit we tested.</li>
          <li>Even the lowest fit, 5.0%, supports a rate change of 7.7%.</li>
        </Bullets>
      </SensitivityPair>
      <Footnote>Indicated rate change at each annual loss cost trend, with a 2.5-year trend period and all other assumptions unchanged. Premium change is the indication applied to $420M of annual premium. Sample values.</Footnote>
    </Slide>
  );
}
