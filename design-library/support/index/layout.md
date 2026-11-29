# Design library: layouts

Each is `items/layout/<id>-<name>.html` in the library folder; print one with `node support/item.js <id>`.

id | type | name | purpose | library

- LY-02 | layout | rail-menu | Section links down the side of a page, the current one filled, others shifting slightly on hover. | library: HTML/CSS
- LY-03 | layout | panel-pair | Two panels side by side, each a finding over its chart, stacking when the page is narrow. | library: ECharts
- LY-04 | layout | finding-panel | A panel framing a chart under its finding, with Show table / Show chart flip, Download all, a note and a source line. | library: ECharts
- LY-05 | layout | note-and-source | The written takeaway under a chart and the small source line naming data-through date and basis. | library: ECharts
- LY-10 | layout | summary-answer-findings | An executive summary for the top of a report or dashboard page: the answer as a one-line headline, a short lede and three numbered key findings side by side (stacked when narrow); pick it when the reader needs the answer and its reasons more than an action. | library: HTML/CSS
- LY-11 | layout | summary-change-why-act | An executive summary as a three-column brief (what changed, why, what to look at next), each column one figure and one or two sentences, stacked when narrow; the third label becomes "What to do" only when the data supports a recommendation; pick it when the page leads to a decision or a next look. | library: HTML/CSS
- LY-12 | layout | summary-band-figures | A one-band executive summary: one sentence with its figures inline and two or three supporting figures beside it (below it when narrow); pick it for dashboards and short pages where the summary must take little height. | library: HTML/CSS
- LY-13 | layout | note-findings-list | Body notes as a short findings list under a heading, each bullet a bold lead-in and one sentence with its figure; pick it for the regular commentary under a section or chart. | library: HTML/CSS
- LY-14 | layout | note-callout | A callout that sets one caveat or implication apart from the body text, with an accent bar and a short label (class "implication" turns the amber caveat blue); pick it when one point must not be missed, never for routine notes. | library: HTML/CSS
- LY-15 | layout | note-beside-chart | A note panel to sit beside any chart (a label, a short heading, two or three sentences with their figures, a source line), dropping below the chart when narrow; its chart is a sample for the preview, so a host puts its own chart in the chart spot or takes the note alone (the element marked data-part="note", kept inside the item wrapper with the item's CSS) beside a chart it already has; pick it when the words explain one chart rather than the whole section. | library: ECharts
