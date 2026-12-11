// DE-06 ask-and-actions, copied from the design library (the deck's JSX form). Edit freely.
// Use for the closing slide: the decision asked for in a callout on the left, the next steps as dated rows with an owner on the right.
// data: none (its words are written in the slide file; a figure in them is a <Fig>)
// Copy AskActions into a slide file: <AskActions ask={<> the ask's words </>}> one <div> per step: when, what, who </AskActions>.
import { Slide, Kicker, Headline, Body, Footnote, Text } from "../../tool/index.js";

function AskActions({ ask, children }) {
  return (
    <Body>
      <div data-layout="DE-06" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 2fr", gap: 30, minHeight: 0 }}>
        <div className="callout" data-kind="ask">{ask}</div>
        <div className="rows fill" data-kind="steps" style={{ "--rows-cols": "120px 1fr 170px" }}>{children}</div>
      </div>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="DE-06">
      <Kicker>Next steps</Kicker>
      <Headline>We ask you to approve the rollout to the two remaining regions in Q1</Headline>
      <AskActions ask={<>
        <Text className="ask-title">Decision needed today</Text>
        <Text className="ask-line">Fund two more onboarding specialists from January.</Text>
        <Text>Cost: $180K a year, within the Q1 budget. Owner: head of onboarding.</Text>
      </>}>
        <div><Text className="row-key small">January</Text><Text>Roll guided setup out to North</Text><Text className="text-muted">Onboarding lead</Text></div>
        <div><Text className="row-key small">February</Text><Text>Roll guided setup out to South</Text><Text className="text-muted">Onboarding lead</Text></div>
        <div><Text className="row-key small">March</Text><Text>Shorten setup from 9 days to 5</Text><Text className="text-muted">Product team</Text></div>
      </AskActions>
      <Footnote>Cost: two specialists at the current onboarding grade. Sample values.</Footnote>
    </Slide>
  );
}
