// CT-28 capsule-count, copied from the design library. Edit freely.
// Use for showing that a small share of members carries a large share of spend; draws two blocks of 100 capsules side by side, one for members and one for allowed dollars, the high-cost group in blue in both, with a large figure under each.
// data: col (number, one); row (number, one); part (number, one); col-2 (number, optional); row-2 (number, optional); part-2 (number, optional); block-name (text, optional); block-figure (number, optional); block-said (text, optional)
// recipe: One row per capsule, 100 a block: col and row 0 to 9, filling row by row from the top left; part 0 is the one to notice (blue), 1 the rest (grey), 2 the empty part (outlined); the second block in the -2 columns; block_file: a second small table, one row a block, with its title, the big figure under it (the blue count) and the words after the figure
// from: james-themes
const file         = "sample";
const block_file   = "blocks";       // one row a block, in order: its title, its big figure and the words after it; null: titles left out
const col    = "col";
const row    = "row";
const part   = "part";      // 0 the group to notice (blue), 1 the rest (grey), 2 the empty part (outlined)
const col_2  = "col_2";     // the second block; null leaves it out
const row_2  = "row_2";
const part_2 = "part_2";
const block_name   = "name";         // block_file: the block's title
const block_figure = "figure";       // block_file: the big figure under it (1); null: none
const block_said   = "said";         // block_file: the words after the figure
const format       = ",";

export const sample = {
  "sample": [
 {"col": 0, "row": 0, "part": 0, "col_2": 0, "row_2": 0, "part_2": 0},
 {"col": 1, "row": 0, "part": 1, "col_2": 1, "row_2": 0, "part_2": 0},
 {"col": 2, "row": 0, "part": 1, "col_2": 2, "row_2": 0, "part_2": 0},
 {"col": 3, "row": 0, "part": 1, "col_2": 3, "row_2": 0, "part_2": 0},
 {"col": 4, "row": 0, "part": 1, "col_2": 4, "row_2": 0, "part_2": 0},
 {"col": 5, "row": 0, "part": 1, "col_2": 5, "row_2": 0, "part_2": 0},
 {"col": 6, "row": 0, "part": 1, "col_2": 6, "row_2": 0, "part_2": 0},
 {"col": 7, "row": 0, "part": 1, "col_2": 7, "row_2": 0, "part_2": 0},
 {"col": 8, "row": 0, "part": 1, "col_2": 8, "row_2": 0, "part_2": 0},
 {"col": 9, "row": 0, "part": 1, "col_2": 9, "row_2": 0, "part_2": 0},
 {"col": 0, "row": 1, "part": 1, "col_2": 0, "row_2": 1, "part_2": 0},
 {"col": 1, "row": 1, "part": 1, "col_2": 1, "row_2": 1, "part_2": 0},
 {"col": 2, "row": 1, "part": 1, "col_2": 2, "row_2": 1, "part_2": 0},
 {"col": 3, "row": 1, "part": 1, "col_2": 3, "row_2": 1, "part_2": 0},
 {"col": 4, "row": 1, "part": 1, "col_2": 4, "row_2": 1, "part_2": 0},
 {"col": 5, "row": 1, "part": 1, "col_2": 5, "row_2": 1, "part_2": 0},
 {"col": 6, "row": 1, "part": 1, "col_2": 6, "row_2": 1, "part_2": 0},
 {"col": 7, "row": 1, "part": 1, "col_2": 7, "row_2": 1, "part_2": 0},
 {"col": 8, "row": 1, "part": 1, "col_2": 8, "row_2": 1, "part_2": 0},
 {"col": 9, "row": 1, "part": 1, "col_2": 9, "row_2": 1, "part_2": 0},
 {"col": 0, "row": 2, "part": 1, "col_2": 0, "row_2": 2, "part_2": 0},
 {"col": 1, "row": 2, "part": 1, "col_2": 1, "row_2": 2, "part_2": 0},
 {"col": 2, "row": 2, "part": 1, "col_2": 2, "row_2": 2, "part_2": 0},
 {"col": 3, "row": 2, "part": 1, "col_2": 3, "row_2": 2, "part_2": 0},
 {"col": 4, "row": 2, "part": 1, "col_2": 4, "row_2": 2, "part_2": 0},
 {"col": 5, "row": 2, "part": 1, "col_2": 5, "row_2": 2, "part_2": 0},
 {"col": 6, "row": 2, "part": 1, "col_2": 6, "row_2": 2, "part_2": 0},
 {"col": 7, "row": 2, "part": 1, "col_2": 7, "row_2": 2, "part_2": 0},
 {"col": 8, "row": 2, "part": 1, "col_2": 8, "row_2": 2, "part_2": 0},
 {"col": 9, "row": 2, "part": 1, "col_2": 9, "row_2": 2, "part_2": 0},
 {"col": 0, "row": 3, "part": 1, "col_2": 0, "row_2": 3, "part_2": 1},
 {"col": 1, "row": 3, "part": 1, "col_2": 1, "row_2": 3, "part_2": 1},
 {"col": 2, "row": 3, "part": 1, "col_2": 2, "row_2": 3, "part_2": 1},
 {"col": 3, "row": 3, "part": 1, "col_2": 3, "row_2": 3, "part_2": 1},
 {"col": 4, "row": 3, "part": 1, "col_2": 4, "row_2": 3, "part_2": 1},
 {"col": 5, "row": 3, "part": 1, "col_2": 5, "row_2": 3, "part_2": 1},
 {"col": 6, "row": 3, "part": 1, "col_2": 6, "row_2": 3, "part_2": 1},
 {"col": 7, "row": 3, "part": 1, "col_2": 7, "row_2": 3, "part_2": 1},
 {"col": 8, "row": 3, "part": 1, "col_2": 8, "row_2": 3, "part_2": 1},
 {"col": 9, "row": 3, "part": 1, "col_2": 9, "row_2": 3, "part_2": 1},
 {"col": 0, "row": 4, "part": 1, "col_2": 0, "row_2": 4, "part_2": 1},
 {"col": 1, "row": 4, "part": 1, "col_2": 1, "row_2": 4, "part_2": 1},
 {"col": 2, "row": 4, "part": 1, "col_2": 2, "row_2": 4, "part_2": 1},
 {"col": 3, "row": 4, "part": 1, "col_2": 3, "row_2": 4, "part_2": 1},
 {"col": 4, "row": 4, "part": 1, "col_2": 4, "row_2": 4, "part_2": 1},
 {"col": 5, "row": 4, "part": 1, "col_2": 5, "row_2": 4, "part_2": 1},
 {"col": 6, "row": 4, "part": 1, "col_2": 6, "row_2": 4, "part_2": 1},
 {"col": 7, "row": 4, "part": 1, "col_2": 7, "row_2": 4, "part_2": 1},
 {"col": 8, "row": 4, "part": 1, "col_2": 8, "row_2": 4, "part_2": 1},
 {"col": 9, "row": 4, "part": 1, "col_2": 9, "row_2": 4, "part_2": 1},
 {"col": 0, "row": 5, "part": 1, "col_2": 0, "row_2": 5, "part_2": 1},
 {"col": 1, "row": 5, "part": 1, "col_2": 1, "row_2": 5, "part_2": 1},
 {"col": 2, "row": 5, "part": 1, "col_2": 2, "row_2": 5, "part_2": 1},
 {"col": 3, "row": 5, "part": 1, "col_2": 3, "row_2": 5, "part_2": 1},
 {"col": 4, "row": 5, "part": 1, "col_2": 4, "row_2": 5, "part_2": 1},
 {"col": 5, "row": 5, "part": 1, "col_2": 5, "row_2": 5, "part_2": 1},
 {"col": 6, "row": 5, "part": 1, "col_2": 6, "row_2": 5, "part_2": 1},
 {"col": 7, "row": 5, "part": 1, "col_2": 7, "row_2": 5, "part_2": 1},
 {"col": 8, "row": 5, "part": 1, "col_2": 8, "row_2": 5, "part_2": 1},
 {"col": 9, "row": 5, "part": 1, "col_2": 9, "row_2": 5, "part_2": 1},
 {"col": 0, "row": 6, "part": 1, "col_2": 0, "row_2": 6, "part_2": 1},
 {"col": 1, "row": 6, "part": 1, "col_2": 1, "row_2": 6, "part_2": 1},
 {"col": 2, "row": 6, "part": 1, "col_2": 2, "row_2": 6, "part_2": 1},
 {"col": 3, "row": 6, "part": 1, "col_2": 3, "row_2": 6, "part_2": 1},
 {"col": 4, "row": 6, "part": 1, "col_2": 4, "row_2": 6, "part_2": 1},
 {"col": 5, "row": 6, "part": 1, "col_2": 5, "row_2": 6, "part_2": 1},
 {"col": 6, "row": 6, "part": 1, "col_2": 6, "row_2": 6, "part_2": 1},
 {"col": 7, "row": 6, "part": 1, "col_2": 7, "row_2": 6, "part_2": 1},
 {"col": 8, "row": 6, "part": 1, "col_2": 8, "row_2": 6, "part_2": 1},
 {"col": 9, "row": 6, "part": 1, "col_2": 9, "row_2": 6, "part_2": 1},
 {"col": 0, "row": 7, "part": 1, "col_2": 0, "row_2": 7, "part_2": 1},
 {"col": 1, "row": 7, "part": 1, "col_2": 1, "row_2": 7, "part_2": 1},
 {"col": 2, "row": 7, "part": 1, "col_2": 2, "row_2": 7, "part_2": 1},
 {"col": 3, "row": 7, "part": 1, "col_2": 3, "row_2": 7, "part_2": 1},
 {"col": 4, "row": 7, "part": 1, "col_2": 4, "row_2": 7, "part_2": 1},
 {"col": 5, "row": 7, "part": 2, "col_2": 5, "row_2": 7, "part_2": 1},
 {"col": 6, "row": 7, "part": 2, "col_2": 6, "row_2": 7, "part_2": 1},
 {"col": 7, "row": 7, "part": 2, "col_2": 7, "row_2": 7, "part_2": 1},
 {"col": 8, "row": 7, "part": 2, "col_2": 8, "row_2": 7, "part_2": 1},
 {"col": 9, "row": 7, "part": 2, "col_2": 9, "row_2": 7, "part_2": 1},
 {"col": 0, "row": 8, "part": 2, "col_2": 0, "row_2": 8, "part_2": 1},
 {"col": 1, "row": 8, "part": 2, "col_2": 1, "row_2": 8, "part_2": 1},
 {"col": 2, "row": 8, "part": 2, "col_2": 2, "row_2": 8, "part_2": 1},
 {"col": 3, "row": 8, "part": 2, "col_2": 3, "row_2": 8, "part_2": 1},
 {"col": 4, "row": 8, "part": 2, "col_2": 4, "row_2": 8, "part_2": 1},
 {"col": 5, "row": 8, "part": 2, "col_2": 5, "row_2": 8, "part_2": 1},
 {"col": 6, "row": 8, "part": 2, "col_2": 6, "row_2": 8, "part_2": 1},
 {"col": 7, "row": 8, "part": 2, "col_2": 7, "row_2": 8, "part_2": 1},
 {"col": 8, "row": 8, "part": 2, "col_2": 8, "row_2": 8, "part_2": 1},
 {"col": 9, "row": 8, "part": 2, "col_2": 9, "row_2": 8, "part_2": 1},
 {"col": 0, "row": 9, "part": 2, "col_2": 0, "row_2": 9, "part_2": 1},
 {"col": 1, "row": 9, "part": 2, "col_2": 1, "row_2": 9, "part_2": 1},
 {"col": 2, "row": 9, "part": 2, "col_2": 2, "row_2": 9, "part_2": 1},
 {"col": 3, "row": 9, "part": 2, "col_2": 3, "row_2": 9, "part_2": 1},
 {"col": 4, "row": 9, "part": 2, "col_2": 4, "row_2": 9, "part_2": 1},
 {"col": 5, "row": 9, "part": 2, "col_2": 5, "row_2": 9, "part_2": 1},
 {"col": 6, "row": 9, "part": 2, "col_2": 6, "row_2": 9, "part_2": 1},
 {"col": 7, "row": 9, "part": 2, "col_2": 7, "row_2": 9, "part_2": 1},
 {"col": 8, "row": 9, "part": 2, "col_2": 8, "row_2": 9, "part_2": 1},
 {"col": 9, "row": 9, "part": 2, "col_2": 9, "row_2": 9, "part_2": 1},
  ],
  "blocks": [
 {"name": "Members", "figure": 1, "said": "in 100 members had over $100K allowed"},
 {"name": "Allowed claims", "figure": 30, "said": "in 100 dollars went to those members"},
  ],
};

export const keyHtml = `
<div class="key"><span><i class="box"></i>Over $100K allowed</span><span><i class="box lite"></i>Other members with claims</span><span><i class="box empty"></i>No claims</span></div>
`;

export const basisLine = "Members enrolled and allowed claims incurred Jan to Sep 2026, paid through Oct 2026 with IBNR. Each capsule is 1% of its block; the order and colours are the same in both blocks. Sample values.";

export const notesText = `
- Each block is a 10 by 10 grid of \`roundRect\` points on hidden value axes: one row per capsule, 100 a block, filling row by row from the top left (col and row 0 to 9, the second block in the _2 columns).
- Keep three parts at most, the one to notice first, in blue; the empty part is outlined only, so it reads as absence. State the period in the legend so the group has a basis.
- The callout under each block counts its blue capsules; replace its words and the block titles.
`;

export default (rows, h, files) => {
  const blocks = [[col, row, part], [col_2, row_2, part_2]].filter(b => b[0] && b[2]);
  const info = (block_file && files[block_file]) || [], names = blocks.map((b, i) => (info[i] && info[i][block_name]) || "");
  const at = i => (2 + 50 * i) + "%";
  return {
    title: blocks.flatMap(([c, w, p], i) => !info[i] ? [] : [
      { text: names[i], left: at(i), top: 10, textStyle: { fontSize: 16, fontWeight: 600, color: "var(--navy)" } },
      { text: (block_figure && info[i][block_figure] != null ? "{b|" + h.format(info[i][block_figure], format) + "} " : "") + (info[i][block_said] || ""), left: at(i), bottom: 0,
        textStyle: { fontSize: 15, fontWeight: "normal", color: "var(--ink)", rich: { b: { fontSize: 30, fontWeight: 700, color: "var(--blue)", padding: [0, 4, 0, 0] } } } },
    ]),
    grid:  blocks.map((b, i) => ({ left: at(i), width: "42%", top: 44, bottom: 54 })),
    xAxis: blocks.map((b, i) => ({ gridIndex: i, type: "value", min: -0.5, max: 9.5, show: false })),
    yAxis: blocks.map((b, i) => ({ gridIndex: i, type: "value", min: -0.5, max: 9.5, inverse: true, show: false })),
    series: blocks.map(([c, w, p], i) => ({ type: "scatter", name: names[i], xAxisIndex: i, yAxisIndex: i, symbol: "roundRect", symbolSize: [30, 13], silent: true,
      data: rows.map(r => [r[c], r[w], r[p]]) })),
    visualMap: { show: false, type: "piecewise", dimension: 2, seriesIndex: blocks.map((b, i) => i),
      pieces: [{ value: 0, color: "var(--blue)", symbol: "roundRect" }, { value: 1, color: "var(--chart-muted)", symbol: "roundRect" }, { value: 2, color: "var(--chart-muted)", symbol: "emptyRoundRect" }] },
  };
};
