// CP-08 option-cards-recommendation, copied from the design library (the deck's JSX form). Edit freely.
// Use for two options and the pick: a plain card for option A and a highlighted card for option B, each with cost, benefit and risk rows, the recommendation in words under them.
// data: none (its words are written in the slide file; a figure in them is a <Fig>)
// Copy OptionCards and Option into a slide file: <OptionCards a={<Option title="..." rows={[["Cost", "..."], ...]} />} b={<Option ... />}> the recommendation </OptionCards>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Fig } from "../../tool/index.js";

function Option({ title, rows }) {
  return (
    <>
      <h3>{title}</h3>
      <div className="rows" data-kind="rows" style={{ "--rows-cols": "80px 1fr", marginTop: 10 }}>
        {rows.map(([key, words], i) => (
          <div key={key} style={{ padding: "9px 0", minHeight: 62, ...(i === rows.length - 1 ? { borderBottom: 0 } : {}) }}>
            <Text className="row-key small">{key}</Text>
            <Text>{words}</Text>
          </div>
        ))}
      </div>
    </>
  );
}

function OptionCards({ a, b, children }) {
  return (
    <Body>
      <div data-layout="CP-08" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 26 }}>
        <div className="card" data-kind="cards" style={{ padding: "16px 24px 10px" }}>{a}</div>
        <div className="callout" data-kind="cards" style={{ padding: "16px 24px 10px" }}>{b}</div>
      </div>
      <div style={{ marginTop: 22 }}>{children}</div>
    </Body>
  );
}

export default function Preview() {
  return (
    <Slide layout="CP-08">
      <Kicker>Options</Kicker>
      <Headline>Raising the reinsurance retention to $5m is worth <Fig v={2.5} f="$,.1" />m a year on average</Headline>
      <OptionCards
        a={<Option title="Option A: keep the $2m retention" rows={[
          ["Cost", "$14.8m of reinsurance premium a year."],
          ["Benefit", "No single claim costs us more than $2m."],
          ["Risk", "The price rose 12% at each of the last two renewals."],
        ]} />}
        b={<Option title="Option B: raise the retention to $5m" rows={[
          ["Cost", "$8.4m of premium, plus $3.9m of extra claims we expect to keep."],
          ["Benefit", "$2.5m a year better than option A on average."],
          ["Risk", "One year in ten, the result is $8m worse than under option A."],
        ]} />}>
        <Text className="text-lg"><strong>We recommend option B from the 1 January renewal.</strong></Text>
        <Text style={{ marginTop: 4 }}>The one-in-ten bad year costs $8m, which is 2% of our $400m of capital.</Text>
      </OptionCards>
      <Footnote>Retention: the part of each claim we pay before reinsurance starts. Premiums from renewal quotes. Claims kept and the one-in-ten year from 10,000 simulated years of large claims. Sample values.</Footnote>
    </Slide>
  );
}
