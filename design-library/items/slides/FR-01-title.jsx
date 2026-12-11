// FR-01 title, copied from the design library (the deck's JSX form). Edit freely.
// Use for the opening slide: a short kicker, the deck's one-line message as a large title, and who and when underneath.
// data: none (its words are written in the slide file)
// Copy TitleSlide into a slide file and write the words inside it; put "bar": false on its line in deck.json (no bottom bar).
import { Slide, Kicker, Headline, Text } from "../../tool/index.js";

function TitleSlide({ children }) {
  return <Slide className="section-divider" layout="FR-01">{children}</Slide>;
}

export default function Preview() {
  return (
    <TitleSlide>
      <Kicker>Results readout</Kicker>
      <Headline as="h1">Guided setup cut early churn from 5.1% to 3.1%</Headline>
      <Text>Customer onboarding team, November 2026</Text>
    </TitleSlide>
  );
}
