// S1: the title slide. No figure. Replace its words.
import { Slide, Kicker, Headline, Text, Notes } from "../../tool/index.js";

// FR-01 title, copied from the design library. Edit freely.
function TitleSlide({ children }) {
  return <Slide className="section-divider" layout="FR-01">{children}</Slide>;
}

export default function S1() {
  return (
    <TitleSlide>
      <Kicker>Readout</Kicker>
      <Headline as="h1">The deck's one-line message</Headline>
      <Text>Team, month and year</Text>
      <Notes>What to say while this slide shows.</Notes>
    </TitleSlide>
  );
}
