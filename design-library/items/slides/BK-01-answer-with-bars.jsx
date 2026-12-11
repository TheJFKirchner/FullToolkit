// BK-01 answer-with-bars, copied from the design library (the deck's JSX form). Edit freely.
// Use for an appendix answer to a question: the question, a one-word answer and a sentence of proof on the left, ranked bars on the right.
// data: the chart's rows (library chart CT-02, ranked bars: paste its block and draw it with <Chart>); the sentence's figures as <Fig>
// Copy AnswerBars into a slide file: <AnswerBars question="..." answer="..." chart={<Chart option={ranked} rows={data.rows} />}> the sentence </AnswerBars>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function AnswerBars({ question, answer, chart, children }) {
  return (
    <Body>
      <div data-layout="BK-01" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 2fr", gap: 30, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <Text className="text-muted">{question}</Text>
          <p className="text-2xl" style={{ marginTop: 10 }}><strong>{answer}</strong></p>
          <div style={{ marginTop: 10 }}>{children}</div>
        </div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"reason": "Setup took too long", "share": 0.38},
 {"reason": "Price", "share": 0.24},
 {"reason": "Missing feature", "share": 0.21},
 {"reason": "Other", "share": 0.17},
];

// library chart CT-02 bars-ranked, pasted
const label       = "reason";
const value       = "share";
const reference   = null;   // a figure: its first value draws the line, named by its column; null draws none
const format      = ".0%";
const axis_format = ".0%";            // the axis ticks

const ranked = (rows, h) => {
  const ref = h.first(rows, reference);
  return {
    grid:  { left: 8, right: 70, top: 30, bottom: 52, containLabel: true },
    xAxis: { type: "value", min: 0, axisLabel: { formatter: h.fmt(axis_format) },
      name: h.title(value), nameLocation: "middle", nameGap: 34,
      nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
    series: [{
      type: "bar", name: h.title(value), barWidth: "56%",
      label: { show: true, position: "right", fontSize: 15, formatter: h.fmt(format) },
      labelLayout: { hideOverlap: true },   // many rows: a label with no room is left out, never drawn over its neighbour
      data: rows.map((r, i) => ({ value: r[value], itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)" } })),   // the leader (first row) in blue
      markLine: ref == null ? undefined : {
        silent: true, symbol: "none", lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
        label: { position: "start", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, format) },
        data: [{ xAxis: ref }],
      },
    }],
  };
};

export default function Preview() {
  return (
    <Slide layout="BK-01">
      <Kicker>Appendix</Kicker>
      <Headline>The reasons customers leave barely moved, and setup time is still first</Headline>
      <AnswerBars question="Question: did customers leave for other reasons instead?" answer="No." chart={<Chart option={ranked} rows={sample} />}>
        <Text>Setup time is still the top reason, at <Fig v={sample[0].share} f=".0%" />. Price and missing features each moved by less than 2 points.</Text>
      </AnswerBars>
      <Footnote>Exit survey, July to October 2026, 1,112 answers. Sample values.</Footnote>
    </Slide>
  );
}
