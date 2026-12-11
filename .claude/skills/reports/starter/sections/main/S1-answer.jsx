// S1: an example answer at the top: the total and the largest month. Figure: example.summary. Replace it.
import { Section, Text, Fig } from "../../tool/index.js";

export default function S1({ data }) {
  return (
    <Section title="The answer">
      <Text>
        The measure came to <Fig v={data.total} f="," /> over <Fig v={data.months} f="," /> months; the largest
        was <Fig v={data.top_month} f="month" /> at <Fig v={data.top_value} f="," />.
      </Text>
    </Section>
  );
}
