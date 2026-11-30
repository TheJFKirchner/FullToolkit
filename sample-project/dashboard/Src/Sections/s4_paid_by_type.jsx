// Paid amount by claim type: CT-34 plain-bars, copied from the design library. Change anything in this file.
// The numbers are worked out in Python from the meta (tables, x, y, agg ...). At every draw the
// data lists in the chart below are refilled; names, colours, labels and axis settings stay as written.
import Item from '../Components/Item.jsx';
import * as w from '../Lib/words.js';

export const meta = {
  id: 's4_paid_by_type', title: 'Paid amount by claim type', tab: 'detail', use: 'CT-34', library: 'echarts',
  description: 'Paid amount by claim type, summed, as plain-bars',
  tables: ['claims_paid'], x: 'claim_type', y: ['paid_amount'], agg: 'sum', ignore: ['claim_type'],
};

// Which column fills which slot of the item; the words readers see for a column; number formats.
export const slots = { label: 'claim_type', value: ['paid_amount'] };
export const names = { claim_type: 'Claim type', paid_amount: 'Paid by claim type' };
export const format = { paid_amount: '$short' };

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

const chart = {
  legend: { top: 0, right: 0 },
  grid: { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
  xAxis: { slot: "label", type: "category", data: ["professional", "facility"] },
  yAxis: { type: "value" },
  series: [
    {
      slot: "value",
      type: "bar",
      barMaxWidth: 64,
      label: { show: true, position: "top" },
      data: [8453999.43, 2810517.46],
    },
  ],
};

export default function Section({ data, metrics }) {
  return <Item use="CT-34" chart={chart} basis={basis} rows={data.rows} slots={slots} names={names} format={format} metrics={metrics} />;
}
