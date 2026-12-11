// DE-01 summary-stats-ask, copied from the design library (the deck's JSX form). Edit freely.
// Use for an executive summary: three figures across the top with a label and a note each, the decision asked for in a callout underneath.
// data: none (its words are written in the slide file; each figure is a <Fig>)
// Copy StatsAsk and Stat into a slide file: <StatsAsk ask={<> the ask's words </>}> three <Stat figure label note /> (lead on the one in blue) </StatsAsk>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Fig } from "../../tool/index.js";

function Stat({ figure, label, note, lead = false }) {
  return (
    <div className={"stat edge" + (lead ? " is-key" : "")}>
      <p className={"stat-value" + (lead ? "" : " plain")} data-kind="figure">{figure}</p>
      <Text className="stat-label">{label}</Text>
      <Text className="stat-note">{note}</Text>
    </div>
  );
}

function StatsAsk({ ask, children }) {
  return (
    <Body>
      <div data-layout="DE-01" style={{ flex: 1, display: "grid", gridTemplateRows: "1fr auto", gap: 24, minHeight: 0, minWidth: 0 }}>
        <div data-kind="stats" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 36, alignContent: "center", alignItems: "start" }}>{children}</div>
        <div className="callout" data-kind="ask" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 28, alignItems: "center" }}>{ask}</div>
      </div>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="DE-01">
      <Kicker>Executive summary</Kicker>
      <Headline>Reserves are <Fig v={42} f="$," />M short, and commercial auto explains most of it</Headline>
      <StatsAsk ask={<>
        <h3 className="text-primary">The ask</h3>
        <Text className="text-lg">Approve a $42M reserve increase in Q4 and a 6% commercial auto rate filing for January.</Text>
      </>}>
        <Stat lead figure={<><Fig v={31} f="$," />M</>} label="of the gap is commercial auto" note="General liability adds $17M. Property gives back $6M." />
        <Stat figure={<Fig v={0.09} f=".0%" />} label="yearly rise in the average auto claim" note="Our prices and reserves assumed 5% a year." />
        <Stat figure={<Fig v={0.034} f=".1%" />} label="of held reserves" note="We hold $1,240M. Our central estimate is $1,282M." />
      </StatsAsk>
      <Footnote>Reserves: money set aside for claims that have happened but are not yet paid. Q3 2026 reserve review, claims data to 30 September 2026. Sample values.</Footnote>
    </Slide>
  );
}
