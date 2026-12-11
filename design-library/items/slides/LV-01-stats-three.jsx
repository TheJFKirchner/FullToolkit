// LV-01 stats-three, copied from the design library (the deck's JSX form). Edit freely.
// Use for the results in three numbers: three large figures side by side, each with a label and a note, the first picked out in blue, and a callout under them with the one-line reading.
// data: the three figures (each a <Fig>)
// Copy StatsThree and Stat into a slide file: <StatsThree callout={<> the reading </>}> <Stat isKey figure={<Fig .. />} label=".." note=".."/> x3 </StatsThree>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Fig } from "../../tool/index.js";

function StatsThree({ callout, children }) {
  return (
    <Body>
      <div className="figures" data-layout="LV-01">
        <div className="stats">{children}</div>
        <div className="callout" data-kind="callout"><Text className="text-lg">{callout}</Text></div>
      </div>
    </Body>
  );
}

function Stat({ figure, label, note, isKey = false }) {
  return (
    <div className={"stat edge" + (isKey ? " is-key" : "")}>
      <p className={"stat-value" + (isKey ? "" : " plain")} data-kind="figure">{figure}</p>
      <Text className="stat-label">{label}</Text>
      <Text className="stat-note">{note}</Text>
    </div>
  );
}

export default function Preview() {
  return (
    <Slide>
      <Kicker>Results</Kicker>
      <Headline>The change beat its target in the first four months</Headline>
      <StatsThree callout="All three moved in the first full month after launch and have held since.">
        <Stat isKey figure={<Fig v={0.031} f=".1%" />} label="early churn in October" note="Target was 3.5%; it was 5.1% before" />
        <Stat figure={<Fig v={0.91} f=".0%" />} label="of new West customers kept" note="Best region; the lowest was 79%" />
        <Stat figure={<Fig v={9} f="{v} days" />} label="to finish setup" note="Down from 14 on the old checklist" />
      </StatsThree>
      <Footnote>Customers who joined April to October 2026. Customer accounts and product event data. Sample values.</Footnote>
    </Slide>
  );
}
