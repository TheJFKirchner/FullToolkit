// CT-46 donut-lead, copied from the design library. Edit freely.
// data: label (text, one); value (number, one)
// recipe: The lead slice first, then the others
const file   = "sample";
const label  = "group";
const value  = "measure_a";    // the first row is the lead slice, named in the centre
const format = "${v}m";

export default (rows, h) => ({
  series: [{
    type: "pie", radius: ["46%", "70%"], center: ["50%", "50%"], startAngle: 90,
    itemStyle: { borderColor: "var(--paper)", borderWidth: 3 },
    label: { show: true, lineHeight: 22, formatter: p => p.name + "\n" + h.format(p.value, format) },
    labelLine: { length: 10, length2: 10 },
    data: rows.map((r, i) => i === 0
      ? { name: r[label], value: r[value], itemStyle: { color: "var(--blue)" }, labelLine: { show: false },
          label: { position: "center", color: "var(--blue)", fontWeight: 600, fontSize: 17, lineHeight: 26 } }
      : { name: r[label], value: r[value], itemStyle: { color: "var(--chart-muted)" } }),
  }],
});
