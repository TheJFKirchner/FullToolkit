// EX-02 data-two-cards, copied from the design library (the deck's JSX form). Edit freely.
// Use for the data and how it was checked: a card of sources with a label and a line each on the left, a card of checks as bullets on the right.
// data: none (its words are written in the slide file; a figure in them is a <Fig>)
// Copy DataCards into a slide file: <DataCards used={<> <div> label, line </div> ... </>} checks={<> <li> ... </li> </>} />.
import { Slide, Kicker, Headline, Body, Footnote, Text } from "../../tool/index.js";

function DataCards({ used, checks }) {
  return (
    <Body>
      <div data-layout="EX-02" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 26, flex: 1, minHeight: 0 }}>
        <div className="card" data-kind="cards">
          <h3>What we used</h3>
          <div className="rows" data-kind="rows" style={{ "--rows-cols": "150px 1fr", marginTop: 14 }}>{used}</div>
        </div>
        <div className="card" data-kind="cards">
          <h3>How we checked it</h3>
          <ul className="bullets" data-kind="bullets" style={{ marginTop: 16 }}>{checks}</ul>
        </div>
      </div>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="EX-02">
      <Kicker>Data and validation</Kicker>
      <Headline>Two sources cover every customer who joined from April to October</Headline>
      <DataCards
        used={<>
          <div><Text className="row-key small">Accounts</Text><Text>18,420 new customers, with join and cancel dates</Text></div>
          <div><Text className="row-key small">Exit survey</Text><Text>1,112 answers from customers who cancelled</Text></div>
        </>}
        checks={<>
          <li>Customer counts match the finance report to within 0.2%</li>
          <li>312 duplicate accounts removed</li>
          <li>Trial accounts left out, because they cannot cancel</li>
        </>} />
      <Footnote>Sources: customer accounts data and exit survey, April to October 2026. Sample values.</Footnote>
    </Slide>
  );
}
