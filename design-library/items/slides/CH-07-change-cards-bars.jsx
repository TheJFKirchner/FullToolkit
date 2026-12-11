// CH-07 change-cards-bars, copied from the design library (the deck's JSX form). Edit freely.
// Use for what moved a figure between two reviews: three change cards on the left (the one that matters as a callout), a titled bar chart of the figure at each review on the right.
// data: the chart's rows (library chart CT-44, highlight bars: paste its block and draw it with <Chart>); each card's figure as <Fig>
// Copy ChangeCards into a slide file: <ChangeCards title="..." chart={<Chart option={bars} rows={data.rows} />}> three <ChangeCard> </ChangeCards>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function ChangeCards({ title, chart, children }) {
  return (
    <Body>
      <div data-layout="CH-07" style={{ flex: 1, display: "grid", gridTemplateColumns: "6fr 5fr", gap: 40, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "grid", gridTemplateRows: "repeat(3, 1fr)", gap: 14, minHeight: 0 }}>{children}</div>
        <div style={{ display: "grid", gridTemplateRows: "auto 1fr", gap: 6, minHeight: 0, minWidth: 0 }}>
          <div className="commentary"><Text className="commentary-title" style={{ marginBottom: 0 }}>{title}</Text></div>
          {chart}
        </div>
      </div>
    </Body>
  );
}

function ChangeCard({ figure, title, tone = "", lead = false, children }) {
  return (
    <div className={lead ? "callout" : "card"} data-kind={lead ? "callout" : "card"} style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 24, alignItems: "center", padding: "14px 24px" }}>
      <p className="text-4xl" data-kind="figure"><strong className={tone}>{figure}</strong></p>
      <div>
        <Text className="slide-text card-title" style={{ fontWeight: 600 }}>{title}</Text>
        <Text style={{ marginTop: 4 }}>{children}</Text>
      </div>
    </div>
  );
}

export const sample = [
 {"group": "Dec 2025", "measure_a": -2000000, "flag": 0},
 {"group": "Mar 2026", "measure_a": 6000000, "flag": 0},
 {"group": "Jun 2026", "measure_a": 15000000, "flag": 0},
 {"group": "Sep 2026", "measure_a": 42000000, "flag": 1},
];

// library chart CT-44 highlight-bars, pasted
const label     = "group";
const value     = "measure_a";
const highlight = "flag";      // 1 marks the bars that stand out, 0 the rest; null: none
const reference = null;    // a figure: its first value draws a dashed line, named by its column; null: none
const format    = "$short";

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
    <Slide layout="CH-07">
      <Kicker>Since last review</Kicker>
      <Headline>The shortfall grew from <Fig v={15000000} f="$short" /> to <Fig v={42000000} f="$short" /> since June, almost all from commercial auto</Headline>
      <ChangeCards title="Shortfall at each quarterly review" chart={<Chart option={bars} rows={sample} />}>
        <ChangeCard lead tone="text-primary" figure={<Fig v={24000000} f="+$short" />} title="Commercial auto, up">Twelve large injury claims opened this year, and smaller claims cost more too.</ChangeCard>
        <ChangeCard figure={<Fig v={9000000} f="+$short" />} title="General liability, up">Court delays pushed 2023 settlements out by a further 2 months.</ChangeCard>
        <ChangeCard tone="text-good" figure={<Fig v={-6000000} f="$short" />} title="Property, down">The 2025 storm claims closed for less than we reserved.</ChangeCard>
      </ChangeCards>
      <Footnote>Shortfall: our central estimate of unpaid claims less the reserves held. Changes are June 2026 to September 2026 and sum to $27M. Sample values.</Footnote>
    </Slide>
  );
}
