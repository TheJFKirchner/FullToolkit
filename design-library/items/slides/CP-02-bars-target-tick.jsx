// CP-02 bars-target-tick, copied from the design library (the deck's JSX form). Edit freely.
// Use for each item against its own plan: bars with a tick at each target and the miss in blue on the left two thirds, a small title, bullets and the so-what on the right.
// data: the chart's rows (group, measure_a, target: CT-07 target-tick bars, drawn with <Chart>); the bullets' figures as <Fig>
// Copy TargetTickCommentary into a slide file: <TargetTickCommentary chart={<Chart option={targetBars} rows={data.rows} />}> words </TargetTickCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function TargetTickCommentary({ chart, children }) {
  return (
    <Body>
      <div className="split" data-layout="CP-02">
        <div>{chart}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

// CT-07 target-tick-bars, copied from the design library. Edit freely.
const targetBars = (() => {
  // Use for showing each item against its own target or plan and picking out the one item the reader must look at, a miss or a beat; draws horizontal bars with a dark tick at each target, the chosen item in blue with its value inside the bar.
  // data: label (text, one); value (number, one); target (number, one)
  const label  = "group";
  const value  = "measure_a";
  const target = "expected";
  const format = ".0%";

  return (rows, h) => {
    const past = r => r[value] > r[target];
    const tick = Math.max(8, Math.min(58, Math.round(200 / rows.length)));
    return {
      grid:  { left: 8, right: 30, top: 30, bottom: 52, containLabel: true },
      xAxis: { type: "value", min: 0, axisLabel: { formatter: h.fmt(format) },
        name: "Loss ratio, calendar year 2025 (%)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
      yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
      series: [
        { type: "bar", name: h.title(value), barWidth: "46%", itemStyle: { color: "var(--chart-muted)" },
          label: { show: true, position: "insideRight", formatter: h.fmt(format), color: "var(--navy)", fontWeight: 600 },
          labelLayout: { hideOverlap: true },
          data: rows.map(r => ({ value: r[value], itemStyle: { color: past(r) ? "var(--blue)" : "var(--chart-muted)" }, label: { color: past(r) ? "var(--paper)" : "var(--navy)" } })) },
        { type: "scatter", name: h.title(target), symbol: "rect", symbolSize: [4, tick], z: 5, labelLayout: { hideOverlap: true }, itemStyle: { color: "var(--navy)" },
          label: { show: true, position: "top", distance: 3, color: "var(--muted)", formatter: p => h.title(target) + " " + h.format(p.value[0], format) },
          data: rows.map(r => [r[target], r[label]]) },
      ],
    };
  };
})();

export const sample = [
 {"group": "Commercial auto", "measure_a": 0.79, "expected": 0.7},
 {"group": "Personal auto", "measure_a": 0.66, "expected": 0.68},
 {"group": "Homeowners", "measure_a": 0.61, "expected": 0.62},
 {"group": "Commercial property", "measure_a": 0.55, "expected": 0.57},
];

export default function Preview() {
  return (
    <Slide layout="CP-02">
      <Kicker>Against plan</Kicker>
      <Headline>Commercial auto was the only line to miss its expected loss ratio in 2025</Headline>
      <TargetTickCommentary chart={<Chart option={targetBars} rows={sample} />}>
        <Text className="commentary-title">Loss ratio against plan, 2025</Text>
        <Bullets>
          <li>Three lines finished 1 to 2 points better than expected.</li>
          <li>Commercial auto finished at <Fig v={sample[0].measure_a} f=".0%" />, 9 points worse, after injury claim costs rose 14%.</li>
        </Bullets>
        <Text className="so-what">Nine points on $85m of commercial auto premium is $7.7m of claims above plan.</Text>
      </TargetTickCommentary>
      <Footnote>Loss ratio: claims incurred as a share of premium earned. Calendar year 2025, actual against the 2025 plan. Sample values.</Footnote>
    </Slide>
  );
}
