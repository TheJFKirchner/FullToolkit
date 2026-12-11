// CP-06 two-numbers-difference, copied from the design library (the deck's JSX form). Edit freely.
// Use for two figures and the gap between them: one figure in a card on the left, the other in a highlighted card on the right, the difference written between them.
// data: the two figures and the difference (each a <Fig>)
// Copy TwoNumbers into a slide file: <TwoNumbers left={<> figure, label, note </>} difference={<> the gap, a note </>} right={<> figure, label, note </>} />.
import { Slide, Kicker, Headline, Body, Footnote, Text, Fig } from "../../tool/index.js";

function TwoNumbers({ left, difference, right }) {
  return (
    <Body className="middle">
      <div data-layout="CP-06" style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 34, alignItems: "stretch" }}>
        <div className="card stat" data-kind="cards">{left}</div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>{difference}</div>
        <div className="callout stat" data-kind="cards">{right}</div>
      </div>
    </Body>
  );
}

export const sample = { central: 324.2, booked: 342.6 };

export default function Preview() {
  const gap = sample.booked - sample.central;
  return (
    <Slide layout="CP-06">
      <Kicker>Estimates</Kicker>
      <Headline>Booked reserves are <Fig v={gap} f="$,.1" />m above the actuarial central estimate</Headline>
      <TwoNumbers
        left={<>
          <p className="stat-value plain" data-kind="figure"><Fig v={sample.central} f="$,.1" />m</p>
          <Text className="stat-label">Actuarial central estimate</Text>
          <Text className="stat-note">The average of the reasonable range of outcomes, at 31 December 2025</Text>
        </>}
        difference={<>
          <Text className="text-2xl text-primary"><strong className="text-primary"><Fig v={gap} f="$,.1" />m higher</strong></Text>
          <Text className="text-muted">a 5.7% margin, up from 3.9% a year ago</Text>
        </>}
        right={<>
          <p className="stat-value" data-kind="figure"><Fig v={sample.booked} f="$,.1" />m</p>
          <Text className="stat-label">Booked reserves</Text>
          <Text className="stat-note">The amount held on the balance sheet for claims not yet paid, at 31 December 2025</Text>
        </>} />
      <Footnote>All lines, net of reinsurance. Year-end 2025 reserve review and audited balance sheet. Sample values.</Footnote>
    </Slide>
  );
}
