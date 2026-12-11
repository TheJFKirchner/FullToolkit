// EX-01 steps-flow, copied from the design library (the deck's JSX form). Edit freely.
// Use for the approach in a few steps: a row of numbered steps, each with a short title and one line of detail.
// data: none (its words are written in the slide file)
// Copy StepsFlow and Step into a slide file: <StepsFlow> one <Step n title detail /> per step (three to five) </StepsFlow>.
import { Slide, Kicker, Headline, Body, Text } from "../../tool/index.js";

function Step({ n, title, detail }) {
  return (
    <div>
      <Text className="step-when">{n}</Text>
      <h3>{title}</h3>
      <Text className="step-detail">{detail}</Text>
    </div>
  );
}

function StepsFlow({ children }) {
  return (
    <Body className="middle">
      <div className="steps" data-layout="EX-01" data-kind="steps">{children}</div>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="EX-01">
      <Kicker>Approach</Kicker>
      <Headline>We compared matched groups of customers on the old and new setup</Headline>
      <StepsFlow>
        <Step n="Step 1" title="Define the group" detail="Customers who joined April to October." />
        <Step n="Step 2" title="Match old and new" detail="Same plan, region and company size." />
        <Step n="Step 3" title="Compare churn" detail="Cancelled within 90 days of joining." />
        <Step n="Step 4" title="Check the reasons" detail="Exit survey answers from those who left." />
      </StepsFlow>
    </Slide>
  );
}
