// FR-02 section-divider, copied from the design library (the deck's JSX form). Edit freely.
// Use for a break between parts of the deck: a short kicker with the section number, the section's name as a large title, one line on what it covers.
// data: none (its words are written in the slide file)
// Copy SectionDivider into a slide file and write the words inside it; put "bar": false on its line in deck.json (no bottom bar).
import { Slide, Kicker, Headline, Text } from "../../tool/index.js";

function SectionDivider({ children }) {
  return <Slide className="section-divider" layout="FR-02">{children}</Slide>;
}

export default function Preview() {
  return (
    <SectionDivider>
      <Kicker>Section 2</Kicker>
      <Headline as="h1">Approach</Headline>
      <Text>How we compared customers on the new setup with customers on the old one.</Text>
    </SectionDivider>
  );
}
