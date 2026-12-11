// DE-05 decision-two-paths, copied from the design library (the deck's JSX form). Edit freely.
// Use for the recommendation: the decision asked for in a callout on the left, two cards on the right for what happens if approved (highlighted) and if it waits.
// data: none (its words are written in the slide file; a figure in them is a <Fig>)
// Copy DecisionPaths and Path into a slide file: <DecisionPaths ask={<> the ask's words </>}> two <Path title key /> with <li> bullets </DecisionPaths>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Fig } from "../../tool/index.js";

function Path({ title, lead = false, children }) {
  return (
    <div className={"card compact" + (lead ? " is-key" : "")} data-kind="cards" style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 24, alignItems: "center" }}>
      <h3>{title}</h3>
      <ul className="bullets" data-kind="bullets">{children}</ul>
    </div>
  );
}

function DecisionPaths({ ask, children }) {
  return (
    <Body>
      <div data-layout="DE-05" style={{ flex: 1, display: "grid", gridTemplateColumns: "2fr 5fr", gap: 30, minHeight: 0, minWidth: 0 }}>
        <div className="callout" data-kind="ask" style={{ alignSelf: "start" }}>{ask}</div>
        <div style={{ display: "grid", gridTemplateRows: "3fr 2fr", gap: 18, minHeight: 0 }}>{children}</div>
      </div>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="DE-05">
      <Kicker>Recommendation</Kicker>
      <Headline>We recommend adding <Fig v={42} f="$," />M to reserves now and raising commercial auto rates 6%</Headline>
      <DecisionPaths ask={<>
        <Text className="ask-title">Decision needed today</Text>
        <Text className="text-xl" style={{ marginTop: 14 }}><strong>Approve a $42M reserve increase in Q4 2026.</strong></Text>
        <Text style={{ marginTop: 14 }}>Support a 6% commercial auto rate filing for January.</Text>
      </>}>
        <Path lead title="If approved">
          <li>Reserves match our $1,282M central estimate at year end.</li>
          <li>The 2026 combined ratio moves once, 96.4% to 99.2%.</li>
          <li>The rate increase adds $25M of premium a year.</li>
        </Path>
        <Path title="If it waits">
          <li>The gap grows about $4M a quarter.</li>
          <li>The year-end actuarial opinion shows a shortfall.</li>
        </Path>
      </DecisionPaths>
      <Footnote>Combined ratio: claims plus expenses as a share of premium; under 100% is an underwriting profit. 2026 premium $1,500M, commercial auto premium $420M. Sample values.</Footnote>
    </Slide>
  );
}
