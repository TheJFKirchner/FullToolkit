// DE-03 audience-rows, copied from the design library (the deck's JSX form). Edit freely.
// Use for what a finding means to each audience: one row per team with its name, the one change it makes with a line of support, and a figure with a note on the right.
// data: none (its words are written in the slide file; each figure is a <Fig>)
// Copy AudienceRows and Audience into a slide file: <AudienceRows> one <Audience who title note figure figureNote /> per team </AudienceRows>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Fig } from "../../tool/index.js";

function AudienceRows({ children }) {
  return (
    <Body>
      <div className="rows" data-layout="DE-03" data-kind="rows" style={{ "--rows-cols": "150px 1fr 190px" }}>{children}</div>
    </Body>
  );
}

function Audience({ who, title, note, figure, figureNote, primary = false }) {
  return (
    <div>
      <Text className="row-key small">{who}</Text>
      <div>
        <h3>{title}</h3>
        <Text style={{ marginTop: 6 }}>{note}</Text>
      </div>
      <div className="stat" style={{ textAlign: "right" }}>
        <p className="text-3xl" data-kind="figure"><strong className={primary ? "text-primary" : undefined}>{figure}</strong></p>
        <Text className="stat-note" style={{ fontSize: "13pt" }}>{figureNote}</Text>
      </div>
    </div>
  );
}

export default function Preview() {
  return (
    <Slide layout="DE-03">
      <Kicker>What it means</Kicker>
      <Headline>Pricing, finance and claims each have one change to make before year end</Headline>
      <AudienceRows>
        <Audience primary who="Pricing" title="File a 6% commercial auto rate increase for 1 January" note="Raise the yearly claim cost growth in the price model from 5% to 9%."
          figure={<>+<Fig v={0.06} f=".0%" /></>} figureNote="rate, about $25M a year" />
        <Audience who="Finance" title="Book $42M of extra claims cost in Q4" note="The 2026 combined ratio ends at 99.2%, still an underwriting profit."
          figure="+2.8 pts" figureNote="on the combined ratio" />
        <Audience who="Claims" title="Review the twelve large auto claims opened this year" note="Their settlement values decide whether the gap is nearer $32M or $42M."
          figure={<Fig v={12} f="," />} figureNote="claims, by 15 December" />
      </AudienceRows>
      <Footnote>Combined ratio: claims plus expenses as a share of premium; under 100% is an underwriting profit. Q3 2026 reserve review. Sample values.</Footnote>
    </Slide>
  );
}
