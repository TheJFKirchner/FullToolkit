// FR-04 goal-three-cards, copied from the design library (the deck's JSX form). Edit freely.
// Use for the goal: a headline stating what the work set out to change, then three side-by-side cards: the problem, the change, and how success is judged (the last as a callout).
// data: none (its words are written in the slide file; a figure in them is a <Fig>)
// Copy GoalCards into a slide file: <GoalCards> <Card title=".."> words </Card> <Card title=".."> words </Card> <Card callout title=".."> words </Card> </GoalCards>.
import { Slide, Headline, Body, Text, Fig } from "../../tool/index.js";

function GoalCards({ children }) {
  return (
    <Body className="middle">
      <div data-layout="FR-04" data-kind="cards" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 26 }}>{children}</div>
    </Body>
  );
}

function Card({ title, callout = false, children }) {
  return (
    <div className={callout ? "callout" : "card"}>
      <h3>{title}</h3>
      <Text style={{ marginTop: 10 }}>{children}</Text>
    </div>
  );
}

export default function Preview() {
  return (
    <Slide layout="FR-04">
      <Headline>We set out to cut the share of new customers who cancel in their first 90 days</Headline>
      <GoalCards>
        <Card title="The problem"><Fig v={0.051} f=".1%" /> of new customers cancelled each month, most before finishing setup.</Card>
        <Card title="The change">A guided setup replaced the self-serve checklist in June.</Card>
        <Card callout title="How we judge it">Early churn at or below <Fig v={0.035} f=".1%" /> a month by October.</Card>
      </GoalCards>
    </Slide>
  );
}
