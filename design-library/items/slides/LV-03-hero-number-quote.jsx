// LV-03 hero-number-quote, copied from the design library (the deck's JSX form). Edit freely.
// Use for the one thing to remember: the key figure very large on the left with its label and a note, the sentence to carry away as a quote on the right.
// data: the figure (a <Fig>)
// Copy HeroQuote into a slide file: <HeroQuote figure={<Fig .. />} quote=".." source=".."> label and note </HeroQuote>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Fig } from "../../tool/index.js";

function HeroQuote({ figure, quote, source, children }) {
  return (
    <Body className="middle">
      <div data-layout="LV-03" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 64, alignItems: "center" }}>
        <div className="stat">
          <p className="stat-value" data-kind="figure" style={{ fontSize: "104pt" }}>{figure}</p>
          {children}
        </div>
        <blockquote data-kind="quote">
          <Text>{quote}</Text>
          <cite>{source}</cite>
        </blockquote>
      </div>
    </Body>
  );
}

export const sample = { measure_a: 42 };

export default function Preview() {
  return (
    <Slide layout="LV-03">
      <Kicker>To remember</Kicker>
      <Headline>Commercial auto claims cost more than our prices assumed, and $42M closes the gap</Headline>
      <HeroQuote figure={<Fig v={sample.measure_a} f="${v}M" />}
        quote="Approve the increase today, and the 6% rate filing fixes the cause from January."
        source="Decision for the audit committee, 21 November 2026">
        <Text className="stat-label text-lg">added to reserves in Q4 2026</Text>
        <Text className="stat-note">3.4% of the $1,240M we hold today</Text>
      </HeroQuote>
      <Footnote>Q3 2026 reserve review, claims data to 30 September 2026. Sample values.</Footnote>
    </Slide>
  );
}
