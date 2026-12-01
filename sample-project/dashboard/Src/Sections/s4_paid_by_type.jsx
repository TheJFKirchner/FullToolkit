// Paid amount by claim type: CT-34 plain-bars.
// Its visual is ./s4_paid_by_type.visual.js: edit it freely (converted by npm run convert).
import Item from '../Components/Item.jsx';
import visual from './s4_paid_by_type.visual.js?raw';
import * as w from '../Lib/words.js';

export const meta = {
  id: 's4_paid_by_type', title: 'Paid amount by claim type', tab: 'detail', use: 'CT-34', library: 'echarts',
  description: 'Paid amount by claim type, summed, as plain-bars',
  tables: ['claims_paid'], x: 'claim_type', y: ['paid_amount'], agg: 'sum', ignore: ['claim_type'],
};

// The heading readers see: the section's finding, in words that switch with the numbers. It starts as the title.
// Make it say what the chart shows, as a template with {metric|format} parts or a function of the metrics (Src/Lib/words.js
// has rose/fell, above/below, one/many, "National" when nothing is chosen), e.g.
//   export const headline = '{largest_label|name} claims paid {largest|compact}, {largest_share|pct:0} of the total';
//   export const headline = (m, f) => `${w.place(f.region)} ${w.rose(m.change)} ${w.pct(m.change)} on the year before`;   (f: the filter values)
// Its metrics: total, largest, largest_label, largest_share, smallest, smallest_label, count
export const headline = '{largest_label|name} claims paid {largest|compact}, {largest_share|pct:0} of the total';

// The bullets under the heading: what else to read from the chart. Keep the {metric|format} parts: they fill in the
// real numbers. A function of the metrics works too: export const note = (m) => `- ...`.
export const note = `
- {smallest_label|name} claims paid {smallest|compact}.
- Every paid claim line is counted, whichever version it is.
`;
export const basis = 'Comes from sample claims data, October 2024 to September 2026; paid claims only';

export default function Section({ data, metrics }) {
  return <Item script={visual} use="CT-34" basis={basis} rows={data.rows} metrics={metrics} />;
}
