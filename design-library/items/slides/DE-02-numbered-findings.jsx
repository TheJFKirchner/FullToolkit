// DE-02 numbered-findings, copied from the design library (the deck's JSX form). Edit freely.
// Use for three or four numbered findings: a large number, a bold finding with one line of support, and the figure it adds up to on the right.
// data: none (its words are written in the slide file; each figure is a <Fig>)
// Copy Findings and Finding into a slide file: <Findings> one <Finding n title note figure /> per finding </Findings>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Fig } from "../../tool/index.js";

function Findings({ children }) {
  return (
    <Body>
      <div className="rows" data-layout="DE-02" data-kind="rows" style={{ "--rows-cols": "60px 1fr 170px" }}>{children}</div>
    </Body>
  );
}

function Finding({ n, title, note, figure }) {
  return (
    <div>
      <Text className="row-key">{n}</Text>
      <div>
        <h3>{title}</h3>
        <Text style={{ marginTop: 6 }}>{note}</Text>
      </div>
      <p className="text-3xl" data-kind="figure" style={{ textAlign: "right" }}><strong>{figure}</strong></p>
    </div>
  );
}

export default function Preview() {
  return (
    <Slide layout="DE-02">
      <Kicker>Takeaways</Kicker>
      <Headline>Two liability lines create the <Fig v={42} f="$," />M gap, and property offsets a little of it</Headline>
      <Findings>
        <Finding n="1" title="Commercial auto claims cost more than we priced for" note="The average claim is rising 9% a year. Prices and reserves assumed 5%." figure="+$31M" />
        <Finding n="2" title="General liability claims are taking longer to settle" note="Claims from 2022 and 2023 close 5 months later than older years, and late claims settle for more." figure="+$17M" />
        <Finding n="3" title="Property storm claims closed below our estimate" note="The 2025 storm claims are 96% paid, so this release is unlikely to reverse." figure={<span className="text-good">&minus;$6M</span>} />
      </Findings>
      <Footnote>Change needed to held reserves by line, Q3 2026 reserve review. A plus sign means reserves must rise. Workers' compensation needs no change. Sample values.</Footnote>
    </Slide>
  );
}
