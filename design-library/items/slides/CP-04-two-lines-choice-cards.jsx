// CP-04 two-lines-choice-cards, copied from the design library (the deck's JSX form). Edit freely.
// Use for choosing between two methods or estimates: the two-line chart across the top, under it a plain card for the method not chosen and a highlighted card for the one selected.
// data: the chart's rows (group, then one column per method: CT-35 plain lines, drawn with <Chart>); the cards' figures as <Fig>
// Copy ChoiceCards into a slide file: <ChoiceCards chart={<Chart ... />} other={<> card words </>} chosen={<> card words </>} />.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function ChoiceCards({ chart, other, chosen }) {
  return (
    <Body>
      <div data-layout="CP-04" style={{ flex: 1, display: "grid", gridTemplateRows: "1fr auto", gap: 18, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>{chart}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 26 }}>
          <div className="card" data-kind="cards" style={{ padding: "14px 22px" }}>{other}</div>
          <div className="callout" data-kind="cards" style={{ padding: "14px 22px" }}>{chosen}</div>
        </div>
      </div>
    </Body>
  );
}

// CT-35 plain-line, copied from the design library. Edit freely.
const twoLines = (() => {
  // Use for one or more measures over time: plain lines, each named at its end, no highlight.
  // data: label (text, one); value (number, one or more)
  const label  = "group";
  const value  = ["paid_method", "blended_method"];
  const format = "${v}m";

  return (rows, h) => ({
    grid:  { left: 8, right: 130, top: 20, bottom: 8, containLabel: true },
    xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
    yAxis: { type: "value", axisLabel: { formatter: h.fmt(format, value[0]) } },
    series: value.map(c => ({
      type: "line", name: h.title(c), showSymbol: false,
      endLabel: { show: true, formatter: "{a}" },
      data: rows.map(r => r[c]),
    })),
  });
})();

export const sample = [
 {"group": "March", "paid_method": 61, "blended_method": 51},
 {"group": "June", "paid_method": 38.5, "blended_method": 52.2},
 {"group": "September", "paid_method": 47, "blended_method": 53.1},
 {"group": "December", "paid_method": 41.2, "blended_method": 52.6},
];

export default function Preview() {
  const last = sample[sample.length - 1];
  return (
    <Slide layout="CP-04">
      <Kicker>Estimates</Kicker>
      <Headline>We selected the blended method's <Fig v={last.blended_method} f="$,.1" />m because the paid method still swings each quarter</Headline>
      <ChoiceCards chart={<Chart option={twoLines} rows={sample} />}
        other={<>
          <h3>Paid method: <Fig v={last.paid_method} f="$,.1" />m</h3>
          <Text className="text-muted" style={{ marginTop: 6 }}>Projects payments so far using past payment patterns. Only 18% of these claims are paid after 12 months, so its answer moved across a $22.5m range.</Text>
        </>}
        chosen={<>
          <h3>Blended method: <Fig v={last.blended_method} f="$,.1" />m, selected</h3>
          <Text style={{ marginTop: 6 }}>Weights the paid projection with the loss ratio expected in pricing. Its answer stayed within a $2.1m range all year.</Text>
        </>} />
      <Footnote>Estimated final cost of 2025 general liability claims, as estimated at each quarter end. The blended method is the Bornhuetter-Ferguson method. Sample values.</Footnote>
    </Slide>
  );
}
