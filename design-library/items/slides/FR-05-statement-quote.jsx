// FR-05 statement-quote, copied from the design library (the deck's JSX form). Edit freely.
// Use for one verbatim line that carries the slide: a customer's or stakeholder's own words, large, with where it came from underneath.
// data: none (its words are written in the slide file)
// Copy StatementQuote into a slide file: <StatementQuote source={<> where the line came from </>}> the quote </StatementQuote>.
import { Slide, Body, Fig } from "../../tool/index.js";

function StatementQuote({ source, children }) {
  return (
    <Body className="middle">
      <blockquote data-layout="FR-05" data-kind="quote">
        <span data-spot="headline">{children}</span>
        <cite data-spot="text">{source}</cite>
      </blockquote>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="FR-05">
      <StatementQuote source={<>Exit survey answer, August. "Setup took too long" is still <Fig v={0.38} f=".0%" /> of the reasons customers give for leaving.</>}>
        "I gave up on day six. Nobody told me which step came next."
      </StatementQuote>
    </Slide>
  );
}
