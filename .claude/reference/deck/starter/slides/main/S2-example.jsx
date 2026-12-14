// S2: an example slide: a measure by month and its largest month. Figure: example.by_month. Replace it.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig, Commentary } from "../../tool/index.js";

// CH-01 line-fit-commentary, copied from the design library. Edit freely.
function ChartCommentary({ chart, children }) {
  return (
    <Body>
      <div className="split" data-layout="CH-01">
        <div>{chart}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

// CT-35 plain-line, copied from the design library. Edit freely.
const valueLine = (() => {
  // Use for one or more measures over time: plain lines, each named at its end, no highlight.
  // data: label (text, one); value (number, one or more)
  const label  = "month";
  const value  = ["value"];
  const format = ",";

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

export default function S2({ data }) {
  return (
    <Slide>
      <Kicker>Example</Kicker>
      <Headline>The largest month was <Fig v={data.top.month} f="month" /></Headline>
      <ChartCommentary chart={<Chart option={valueLine} rows={data.rows} />}>
        <Text className="commentary-title">Value by month</Text>
        <Bullets>
          <li>It reached <Fig v={data.top.value} f="," />.</li>
        </Bullets>
        <Commentary id="C1" />
      </ChartCommentary>
      <Footnote>Made-up values. A source note: what data, what period, what was left out.</Footnote>
    </Slide>
  );
}
