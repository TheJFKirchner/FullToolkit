// CT-19 mix-shift-columns, copied from the design library. Edit freely.
// Use for showing how the make-up of spend changes over time, or that a result changed because the mix changed (two columns for two points), such as service category mix of PMPM; draws 100% stacked columns across several years, the shifting segment at the base in blue, the rest grey, shares inside, names at the right and the total level under each year.
// data: period (text, one); part (number, one or more); shift (figure, optional)
// recipe: part: one column per segment, each a share of the period's total (a fraction) so a column sums to 1; the segment that moves first; shift: that segment's change in share from the first period to the last, in points (9)
// from: james-themes
const file         = "sample";
const period       = "period";
const part         = ["pharmacy", "inpatient", "outpatient", "professional", "other"];   // the segment that moves first
const shift        = "shift";        // a figure: the first segment's change in share since the first period, in points (9); null: none
const format       = ".0%";
const shift_format = "+{v} pts";

export const sample = [
 {"period": "2021\n$410 PMPM", "pharmacy": 0.18, "inpatient": 0.3, "outpatient": 0.22, "professional": 0.24, "other": 0.06, "shift": 9},
 {"period": "2022\n$435 PMPM", "pharmacy": 0.2, "inpatient": 0.29, "outpatient": 0.22, "professional": 0.23, "other": 0.06},
 {"period": "2023\n$460 PMPM", "pharmacy": 0.22, "inpatient": 0.28, "outpatient": 0.22, "professional": 0.22, "other": 0.06},
 {"period": "2024\n$495 PMPM", "pharmacy": 0.25, "inpatient": 0.27, "outpatient": 0.21, "professional": 0.21, "other": 0.06},
 {"period": "2025\n$530 PMPM", "pharmacy": 0.27, "inpatient": 0.26, "outpatient": 0.21, "professional": 0.2, "other": 0.06},
];

export const basisLine = "Allowed PMPM by service category, calendar years, incurred and complete. Sample values.";

export const notesText = `
- The segment that moves goes at the bottom, on the common baseline, so its growth reads by height; the others are context in one grey with paper borders between them.
- Names are the right-hand labels of the last column (no legend); the total level sits in the category label, so the reader sees mix and size together.
- Each part column is a share of its period's total, so a column sums to 1. Mark an incomplete year in its category label; keep to five segments, grouping the rest as Other.
`;

export default (rows, h) => {
  const last = rows.length - 1, sh = h.first(rows, shift), since = String(rows[0][period]).split("\n")[0];
  return {
    grid:  { left: 8, right: 170, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[period]), axisLabel: { lineHeight: 20, interval: 0 } },
    yAxis: { type: "value", min: 0, max: 1, interval: 0.25, axisLabel: { formatter: h.fmt(format) },
      name: "Share of allowed PMPM (%)", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: part.map((c, i) => ({
      type: "bar", name: h.title(c), stack: "mix", barWidth: "56%",
      itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)", borderColor: "var(--paper)", borderWidth: 2 },
      label: { show: true, position: "inside", fontSize: 14, fontWeight: i === 0 ? 700 : 400, color: i === 0 ? "var(--paper)" : "var(--ink)", formatter: h.fmt(format) },
      data: rows.map((r, j) => j < last ? r[c] : { value: r[c], label: { position: "right", distance: 12, lineHeight: 19, color: i === 0 ? "var(--blue)" : "var(--ink)",
        formatter: h.title(c) + "  " + h.format(r[c], format) + (i === 0 && sh != null ? "\n" + h.format(sh, shift_format) + " since " + since : "") } }),
    })),
  };
};
