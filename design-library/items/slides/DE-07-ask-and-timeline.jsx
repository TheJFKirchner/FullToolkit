// DE-07 ask-and-timeline, copied from the design library (the deck's JSX form). Edit freely.
// Use for the close when dates matter: what it starts with in a callout across the top, a row of dated steps with an owner under it, the current one in blue.
// data: none (its words are written in the slide file; a figure in them is a <Fig>)
// Copy AskTimeline and Step into a slide file: <AskTimeline ask={<> the ask's words </>}> one <Step when what who /> per step (current on the first) </AskTimeline>.
import { Slide, Kicker, Headline, Body, Footnote, Text } from "../../tool/index.js";

function Step({ when, what, who, current = false }) {
  return (
    <div className={current ? "is-current" : undefined}>
      <Text className="step-when">{when}</Text>
      <Text><strong>{what}</strong></Text>
      <Text className="step-detail text-muted">{who}</Text>
    </div>
  );
}

function AskTimeline({ ask, children }) {
  return (
    <Body className="middle">
      <div className="callout" data-layout="DE-07" data-kind="ask" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 28, alignItems: "center", marginBottom: 54 }}>{ask}</div>
      <div className="steps" data-kind="steps">{children}</div>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="DE-07">
      <Kicker>Next steps</Kicker>
      <Headline>The increase is booked by 31 December if the committee approves on 21 November</Headline>
      <AskTimeline ask={<>
        <h3 className="text-primary">Starts with</h3>
        <Text className="text-lg">Audit committee approval of the $42M reserve increase and the 6% rate filing.</Text>
      </>}>
        <Step current when="21 November" what="Committee approves the increase" who="Chief actuary" />
        <Step when="5 December" what="Rate filing goes to the regulator" who="Head of pricing" />
        <Step when="15 December" what="Large claim review is finished" who="Claims director" />
        <Step when="31 December" what="$42M is booked in the Q4 accounts" who="Financial controller" />
        <Step when="February 2027" what="Q4 review tests the 9% trend again" who="Reserving team" />
      </AskTimeline>
      <Footnote>Dates are in 2026 unless shown. Q3 2026 reserve review. Sample values.</Footnote>
    </Slide>
  );
}
