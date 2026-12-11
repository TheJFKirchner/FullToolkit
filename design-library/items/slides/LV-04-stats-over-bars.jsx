// LV-04 stats-over-bars, copied from the design library (the deck's JSX form). Edit freely.
// Use for a position and how it got there: three figures in a row on top (two cards and a callout for the key one), under them a bar chart on the left and bullets on the right.
// data: the three figures (each a <Fig>); the chart's rows (the highlight-bars chart: paste its block and draw it with <Chart>)
// Copy StatsOverBars and StatCard into a slide file: <StatsOverBars stats={<> three <StatCard> </>} chart={<Chart option={bars} rows={data.rows} />}> bullets </StatsOverBars>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function StatsOverBars({ stats, chart, children }) {
  return (
    <Body>
      <div data-layout="LV-04" style={{ flex: 1, display: "grid", gridTemplateRows: "auto 1fr", gap: 22, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 26 }}>{stats}</div>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 30, minHeight: 0, minWidth: 0 }}>
          <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>{chart}</div>
          <div className="commentary">{children}</div>
        </div>
      </div>
    </Body>
  );
}

function StatCard({ figure, label, note, callout = false }) {
  return (
    <div className={(callout ? "callout" : "card") + " stat"}>
      <p className={"stat-value" + (callout ? "" : " plain")} data-kind="figure">{figure}</p>
      <Text className="stat-label">{label}</Text>
      <Text className="stat-note">{note}</Text>
    </div>
  );
}

// CT-44 highlight-bars, copied from the design library. Edit freely.
const highlightBars = (() => {
  // Use for comparing a few groups or periods with the bars that matter in blue and the rest light grey, values on the bars, an optional dashed reference line.
  // data: label (text, one); value (number, one); highlight (number, optional); reference (figure, optional)
  const label     = "group";
  const value     = "measure_a";
  const highlight = "flag";      // 1 marks the bars that stand out, 0 the rest; null: none
  const reference = null;    // a figure: its first value draws a dashed line, named by its column; null: none
  const format    = "${v}m";

  return (rows, h) => {
    const ref = h.first(rows, reference);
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
})();

export const sample = [
 {"group": "Sep 2025", "measure_a": 58, "flag": 0}, {"group": "Dec 2025", "measure_a": 55, "flag": 0},
 {"group": "Mar 2026", "measure_a": 51, "flag": 0}, {"group": "Jun 2026", "measure_a": 47, "flag": 0},
 {"group": "Sep 2026", "measure_a": 36, "flag": 1},
];

export default function Preview() {
  return (
    <Slide layout="LV-04">
      <Kicker>Reserve position</Kicker>
      <Headline>Carried reserves are $36m above our central estimate, down from $47m in June</Headline>
      <StatsOverBars
        stats={<>
          <StatCard figure={<><Fig v={1248} f="$," />m</>} label="Carried reserve" note="The amount held on the balance sheet" />
          <StatCard figure={<><Fig v={1212} f="$," />m</>} label="Indicated reserve" note="Our central estimate of unpaid claims" />
          <StatCard callout figure={<><Fig v={36} f="$," />m</>} label="Margin" note="3.0% of the indicated reserve; 4.0% in June" />
        </>}
        chart={<Chart option={highlightBars} rows={sample} />}>
        <Bullets>
          <li>The margin has narrowed at each of the last four reviews.</li>
          <li>This quarter's $11m fall is the largest of the four.</li>
        </Bullets>
      </StatsOverBars>
      <Footnote>Margin: carried reserve less indicated reserve, at each quarterly review. $ millions, net of reinsurance, at 30 September 2026. Source: Q3 2026 reserve review. Sample values.</Footnote>
    </Slide>
  );
}
