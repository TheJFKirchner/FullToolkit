// Paid amount by month: CT-35 plain-line.
// Its visual is ./s2_paid_by_month.visual.js: edit it freely (converted by npm run convert).
import Item from '../Components/Item.jsx';
import visual from './s2_paid_by_month.visual.js?raw';
import * as w from '../Lib/words.js';

export const meta = {
  id: 's2_paid_by_month', title: 'Paid amount by month', tab: 'overview', use: 'CT-35', commentary: 'C1', library: 'echarts',
  description: 'Paid amount by month, summed, as plain-line',
  tables: ['claims_paid'], x: 'paid_date', period: 'month', y: ['paid_amount'], agg: 'sum',
};

// The heading readers see: the section's finding, in words that switch with the numbers. It starts as the title.
// Make it say what the chart shows, as a template with {metric|format} parts or a function of the metrics (Src/Lib/words.js
// has rose/fell, above/below, one/many, "National" when nothing is chosen), e.g.
//   export const headline = 'Paid peaked at {largest|compact} in {largest_label|month}';
//   export const headline = (m, f) => `${w.place(f.region)} ${w.rose(m.change)} ${w.pct(m.change)} on the year before`;   (f: the filter values)
// Its metrics: total, largest, largest_label, latest, latest_label, change, change_label, count
export const headline = 'Paid peaked at {largest|compact} in {largest_label|month}';

// The bullets under the heading: what else to read from the chart. Keep the {metric|format} parts: they fill in the
// real numbers. A function of the metrics works too: export const note = (m) => `- ...`.
export const note = `
- {latest_label|month} paid {latest|compact}.
- Months follow the date each claim was paid.
`;
export const basis = 'Comes from sample claims data, October 2024 to September 2026; paid claims only';

export default function Section({ data, metrics }) {
  return <Item script={visual} use="CT-35" basis={basis} rows={data.rows} metrics={metrics} />;
}
