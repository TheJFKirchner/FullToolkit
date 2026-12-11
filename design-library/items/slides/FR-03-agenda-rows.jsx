// FR-03 agenda-rows, copied from the design library (the deck's JSX form). Edit freely.
// Use for the agenda: a headline, then one row per part of the deck with its number, its name and one line on what it covers.
// data: none (its words are written in the slide file)
// Copy AgendaRows into a slide file: <AgendaRows> one <div> per part: number, name (<h3>), what it covers </AgendaRows>.
import { Slide, Headline, Body, Text } from "../../tool/index.js";

function AgendaRows({ children }) {
  return (
    <Body>
      <div className="rows" data-layout="FR-03" data-kind="rows" style={{ "--rows-cols": "60px 260px 1fr" }}>{children}</div>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="FR-03">
      <Headline>What we cover</Headline>
      <AgendaRows>
        <div><Text className="row-key small">1</Text><h3>Goal</h3><Text>What we set out to change, and how we would know</Text></div>
        <div><Text className="row-key small">2</Text><h3>Approach</h3><Text>How new and old onboarding were compared</Text></div>
        <div><Text className="row-key small">3</Text><h3>Results</h3><Text>What happened to early churn, and where</Text></div>
        <div><Text className="row-key small">4</Text><h3>Next steps</h3><Text>The rollout we are asking you to approve</Text></div>
      </AgendaRows>
    </Slide>
  );
}
