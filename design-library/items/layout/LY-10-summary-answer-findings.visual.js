// LY-10 summary-answer-findings, copied from the design library. Edit freely.
// Use for an executive summary at the top of a report or dashboard page when the reader needs the answer and its reasons more than an action: the answer as a one-line headline, a short lede and three numbered key findings side by side (stacked when narrow).
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure)
// sits: top
const file       = "sample";
const figure     = "figure";
const figure_2   = "figure_2";
const figure_3   = "figure_3";
const figure_4   = "figure_4";
const figure_5   = "figure_5";
const format     = ".1%";
const figure_2_format = "{v.1} points";
const figure_3_format = ".1%";
const figure_4_format = "{v.1}";
const figure_5_format = "{v.1} points";

export const sample = [
 {"figure": 0.068, "figure_2": 4.1, "figure_3": 0.006, "figure_4": 3.9, "figure_5": 2.7},
];

export default (rows, h) => {
  const n = (c, s) => h.html`<span class="fg">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<section class="lib-panel xa">
<p class="lib-lab" data-spot="kicker">Executive summary</p>
<h2 class="xa-head" data-spot="headline">Cost per member is up ${n(figure, format)} on last year, about twice the planned rise</h2>
<p class="xa-lede" data-spot="text">Most of the rise comes from higher prices for outpatient care, not from members using more care; the gap to plan has started to close.</p>
<ol class="xa-list" data-spot="bullets">
<li><b>Prices drive the rise.</b> Outpatient prices add ${n(figure_2, figure_2_format)} of it, mostly imaging and day surgery.</li>
<li><b>Use is steady.</b> Visits per thousand members moved ${n(figure_3, figure_3_format)}, inside the normal range.</li>
<li><b>The gap to plan is narrowing.</b> It fell from ${n(figure_4, figure_4_format)} to ${n(figure_5, figure_5_format)} over the last three months.</li>
</ol>
</section>`;
};

export const css = `
.xa { display: flex; flex-direction: column; padding: 24px 28px 16px; }
.xa > .lib-lab { font-size: 12px; }
.xa .xa-head { margin: 8px 0 0; font: var(--heading-weight) 28px/1.2 var(--heading-font); color: var(--navy); max-width: 26em; }
.xa .xa-lede { margin: 12px 0 0; font-size: 16px; line-height: 1.55; color: var(--ink); max-width: 68ch; }
.xa .xa-list { list-style: none; counter-reset: xa; margin: 24px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 16px 32px; }
.xa .xa-list li { flex-grow: 1; flex-basis: calc((640px - 100%) * 999); min-width: 0; counter-increment: xa; position: relative; padding: 16px 0 0 40px; border-top: 2px solid var(--navy); font-size: 15px; line-height: 1.55; color: var(--ink); }
.xa .xa-list li::before { content: counter(xa); position: absolute; left: 0; top: 14px; width: 26px; height: 26px; border-radius: 50%; background: var(--tint); color: var(--navy); font: 700 13px/26px var(--heading-font); font-variant-numeric: tabular-nums; text-align: center; }
.xa .xa-list b { display: block; margin-bottom: 4px; line-height: 1.4; color: var(--navy); }
.xa .fg { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
`;
