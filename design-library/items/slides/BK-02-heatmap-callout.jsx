// BK-02 heatmap-callout, copied from the design library (the deck's JSX form). Edit freely.
// Use for a diagnostic grid with a note on how to read it: a callout across the top, the heatmap under it.
// data: the chart's rows (library chart CT-10, a heatmap grid: paste its block and draw it with <Chart>); the callout's figures as <Fig>
// Copy HeatmapCallout into a slide file: <HeatmapCallout chart={<Chart option={heatmap} rows={data.rows} />}> the callout's words </HeatmapCallout>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function HeatmapCallout({ chart, children }) {
  return (
    <Body>
      <div data-layout="BK-02" style={{ flex: 1, display: "grid", gridTemplateRows: "auto 1fr", gap: 18, minHeight: 0, minWidth: 0 }}>
        <div className="callout" data-kind="callout">{children}</div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"age": "Months 9 to 21", "cohort": "2021", "factor": 1.51, "flag": 0},
 {"age": "Months 21 to 33", "cohort": "2021", "factor": 1.21, "flag": 0},
 {"age": "Months 33 to 45", "cohort": "2021", "factor": 1.07, "flag": 0},
 {"age": "Months 45 to 57", "cohort": "2021", "factor": 1.04, "flag": 1},
 {"age": "Months 9 to 21", "cohort": "2022", "factor": 1.52, "flag": 0},
 {"age": "Months 21 to 33", "cohort": "2022", "factor": 1.22, "flag": 0},
 {"age": "Months 33 to 45", "cohort": "2022", "factor": 1.12, "flag": 1},
 {"age": "Months 9 to 21", "cohort": "2023", "factor": 1.53, "flag": 0},
 {"age": "Months 21 to 33", "cohort": "2023", "factor": 1.27, "flag": 1},
 {"age": "Months 9 to 21", "cohort": "2024", "factor": 1.69, "flag": 1},
 {"age": "Months 9 to 21", "cohort": "Prior selection", "factor": 1.52, "flag": 0},
 {"age": "Months 21 to 33", "cohort": "Prior selection", "factor": 1.21, "flag": 0},
 {"age": "Months 33 to 45", "cohort": "Prior selection", "factor": 1.08, "flag": 0},
 {"age": "Months 45 to 57", "cohort": "Prior selection", "factor": 1.03, "flag": 0},
];

// library chart CT-10 heatmap-grid, pasted
const column = "age";
const row    = "cohort";
const value  = "factor";
const flag   = "flag";      // 1 marks the cells that stand out, 0 the rest
const format = ",.2";   // two decimals always: 1.50

const heatmap = (rows, h) => ({
  grid:  { left: 48, right: 64, top: 60, bottom: 8, containLabel: true },
  xAxis: { type: "category", position: "top", axisLine: { show: false }, data: h.unique(rows, column),
    name: "Age-to-age paid development factor, by months since incurral", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
  yAxis: { type: "category", inverse: true, axisLine: { show: false }, data: h.unique(rows, row),
    name: "Incurred month", nameLocation: "start", nameGap: 12, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "center" } },
  visualMap: { show: false, type: "piecewise", dimension: 3, pieces: [{ value: 0, color: "var(--rule)" }, { value: 1, color: "var(--blue)" }] },
  series: [{
    type: "heatmap", itemStyle: { borderColor: "var(--paper)", borderWidth: 4 },
    label: { show: true, fontSize: 17, color: "var(--navy)", formatter: p => h.format(p.value[2], format) },
    data: rows.map(r => ({ value: [r[column], r[row], r[value], r[flag]],
      label: r[flag] ? { color: "var(--paper)", fontWeight: 600 } : undefined })),
  }],
});

export default function Preview() {
  return (
    <Slide layout="BK-02">
      <Kicker>Diagnostics</Kicker>
      <Headline>Every commercial auto growth factor in the latest year is above the one we had selected</Headline>
      <HeatmapCallout chart={<Chart option={heatmap} rows={sample} />}>
        <Text>Read along the blue diagonal: each factor from the year to September 2026 is higher than the prior selection in the bottom row. The largest gap is accident year 2024, at <Fig v={1.69} f=",.2" /> against <Fig v={1.52} f=",.2" />.</Text>
      </HeatmapCallout>
      <Footnote>Growth factor: recorded cost (payments plus case estimates) at the later age divided by the earlier age. 1.69 means it grew 69%. Rows are accident years. Sample values.</Footnote>
    </Slide>
  );
}
