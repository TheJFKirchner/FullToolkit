// Paid amount by month: CT-35 plain-line, copied from the design library. Change anything in this file.
// The numbers are worked out in Python from the meta (tables, x, y, agg ...). At every draw the
// data lists in the chart below are refilled; names, colours, labels and axis settings stay as written.
import Item from '../Components/Item.jsx';
import * as w from '../Lib/words.js';

export const meta = {
  id: 's2_paid_by_month', title: 'Paid amount by month', tab: 'overview', use: 'CT-35', commentary: 'C1', library: 'echarts',
  description: 'Paid amount by month, summed, as plain-line',
  tables: ['claims_paid'], x: 'paid_date', period: 'month', y: ['paid_amount'], agg: 'sum',
};

// Which column fills which slot of the item; the words readers see for a column; number formats.
export const slots = { label: 'paid_date', value: ['paid_amount'] };
export const names = { paid_date: 'Month', paid_amount: 'Paid' };
export const format = { paid_amount: '$short', paid_date: 'month' };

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

const chart = {
  grid: { left: 8, right: 130, top: 20, bottom: 8, containLabel: true },
  xAxis: {
    slot: "label",
    type: "category",
    boundaryGap: false,
    data: [
      "Oct 24", "Nov 24", "Dec 24", "Jan 25", "Feb 25", "Mar 25", "Apr 25", "May 25", "Jun 25", "Jul 25",
      "Aug 25", "Sep 25", "Oct 25", "Nov 25", "Dec 25", "Jan 26", "Feb 26", "Mar 26", "Apr 26", "May 26",
      "Jun 26", "Jul 26", "Aug 26", "Sep 26",
    ],
  },
  yAxis: { type: "value" },
  series: [
    {
      slot: "value",
      type: "line",
      showSymbol: false,
      endLabel: { show: true, formatter: "{a}" },
      data: [
        403435.61, 382317.28, 358446.85, 365715.7, 409200.85, 408278.86, 406685.83, 337369.68, 361605.81, 436998.35,
        426590.22, 382484.33, 377113.86, 405328.2, 320472.39, 498947.94, 468809.55, 704721.99, 650316.71, 719392.8,
        593330.12, 567252.74, 483612.78, 527868.93,
      ],
    },
  ],
};

export default function Section({ data, metrics }) {
  return <Item use="CT-35" chart={chart} basis={basis} rows={data.rows} slots={slots} names={names} format={format} metrics={metrics} />;
}
