// AN-08 stack-regroup, copied from the design library. Edit freely.
// Use for an animated chart, placed whole (a motion moves a chart the project already has): a stacked column chart whose blocks slide from columns by one grouping into columns by another, each block keeping its colour and label, so the reader follows the same pieces into the new grouping.
// data: title (figure, optional); caption (figure, optional); group (text, one); second-group (text, one); value (number, one); label (text, one); group-total (number, one); second-group-total (number, one)
// recipe: group-total, second-group-total: its column's total under each grouping
// attaches: blocks
// fits: deck, report
// from: design-library
const file = "sample";
const title = "title";
const caption = "caption";
const group = "group";
const second_group = "type";
const value = "value";
const label = "label";
const group_total = "group_total";
const second_group_total = "type_total";
const format = "${v.1}M";

export const css = `
.play .piece { transition: left .8s cubic-bezier(.4, 0, .2, 1), bottom .8s cubic-bezier(.4, 0, .2, 1); }
.play .col-lab { animation: land .45s ease-out .6s both; }
.snap .piece { transition: none; }
@keyframes land { from { opacity: 0; } }
.stage { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.stage > .visual-out { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.regroup { position: relative; flex: 1; min-height: 0; margin: 30px 0 38px; border-bottom: 1.5px solid var(--rule); }
.piece { position: absolute; box-sizing: border-box; border: 1.5px solid var(--paper); padding: 4px 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; color: var(--paper); overflow: hidden; }
.pa { background: var(--navy); } .pb { background: var(--blue); } .pc { background: var(--teal); }
.col-lab { position: absolute; text-align: center; }
.col-lab.tot { font: var(--heading-weight) 16px var(--heading-font); color: var(--navy); }
.col-lab.name { top: calc(100% + 8px); font-size: 15px; color: var(--ink); }
.ctl, .key { display: flex; align-items: center; gap: 24px; font-size: 13px; color: var(--muted); }
.key i { display: inline-block; width: 14px; height: 14px; margin-right: 6px; vertical-align: -2px; }
`;

export const sample = [
 {"title": "Group A leads, but by type the split is close", "caption": "Value, $M · each block is one group within one type; total $11.0M", "group": "Group A", "type": "Type 1", "value": 3, "label": "A · Type 1", "group_total": 5, "type_total": 6},
 {"group": "Group A", "type": "Type 2", "value": 2, "label": "A · Type 2", "group_total": 5, "type_total": 5},
 {"group": "Group B", "type": "Type 1", "value": 1.6, "label": "B · Type 1", "group_total": 4, "type_total": 6},
 {"group": "Group B", "type": "Type 2", "value": 2.4, "label": "B · Type 2", "group_total": 4, "type_total": 5},
 {"group": "Group C", "type": "Type 1", "value": 1.4, "label": "C · Type 1", "group_total": 2, "type_total": 6},
 {"group": "Group C", "type": "Type 2", "value": 0.6, "label": "C · Type 2", "group_total": 2, "type_total": 5},
];

export const basisLine = "Sample values";

export const motionJs = `
(function () {
  var box = document.querySelector('[data-visual]'), W = 26, cur = 'second-group', timer, attr = (p, k) => p.getAttribute(k);
  var spec = ItemHost.header(box.querySelector('script[type="text/x-visual"]').textContent).consts.format;
  function layout(by, move) {
    var plot = box.querySelector('.regroup');
    if (!plot) return;
    var pieces = [].slice.call(plot.querySelectorAll('.piece')), groups = [], sums = [], totals = [], MAX = 0;
    cur = by;
    plot.classList.toggle('snap', !move);
    plot.querySelectorAll('.col-lab').forEach(el => el.remove());
    pieces.forEach(function (p) {
      MAX = Math.max(MAX, 1.08 * Math.max(+attr(p, 'data-gt'), +attr(p, 'data-st')));
      if (groups.indexOf(attr(p, 'data-' + by)) < 0) { groups.push(attr(p, 'data-' + by)); sums.push(0); totals.push(+attr(p, by === 'group' ? 'data-gt' : 'data-st')); }
    });
    var slot = 100 / groups.length, left = function (i) { return slot * i + (slot - W) / 2; };
    pieces.forEach(function (p) {
      var i = groups.indexOf(attr(p, 'data-' + by)), v = +attr(p, 'data-v');
      p.style.left = left(i) + '%'; p.style.width = W + '%';
      p.style.bottom = (sums[i] / MAX * 100) + '%'; p.style.height = (v / MAX * 100) + '%';
      sums[i] += v;
    });
    groups.forEach(function (g, i) {
      [['tot', ItemHost.format(totals[i], spec), totals[i] / MAX * 100], ['name', g, null]].forEach(function (c) {
        var el = document.createElement('div');
        el.className = 'col-lab ' + c[0]; el.textContent = c[1]; el.style.left = left(i) + '%'; el.style.width = W + '%';
        if (c[2] != null) el.style.bottom = 'calc(' + c[2] + '% + 6px)';
        plot.appendChild(el);
      });
    });
    box.querySelectorAll('.lib-seg button').forEach(b => b.setAttribute('aria-pressed', String(attr(b, 'data-by') === by)));
    void plot.offsetWidth;
    plot.classList.remove('snap');
  }
  function play() {
    clearTimeout(timer);
    if (!ItemEngine.motion()) return layout('second-group', false);
    layout('group', false);
    timer = setTimeout(function () { layout('second-group', true); }, 1000);
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-by]');
    if (b) { clearTimeout(timer); ItemEngine.force(); layout(attr(b, 'data-by'), true); }
  });
  addEventListener('item:replay', play);
  addEventListener('item:draw', function () { layout(cur, false); });
  play();
})();
`;

export const wrapHtml = {
  box: " class=\"stage\"",
  before: "<div class=\"lib-panel stage\">",
  basisClass: "lib-source",
  after: "</div>",
};

export default (rows, h) => {
  const firsts = h.unique(rows, group), tone = g => "p" + "abc"[firsts.indexOf(g) % 3];
  return h.html`
<h2>${h.first(rows, title)}</h2><p class="cap">${h.first(rows, caption)}</p>
<div class="ctl"><div class="lib-seg" role="group"><button type="button" aria-pressed="false" data-by="group">By ${h.title(group)}</button><button type="button" aria-pressed="true" data-by="second-group">By ${h.title(second_group)}</button></div>
<div class="key">${firsts.slice(0, 3).map(g => h.html`<span><i class="${tone(g)}"></i>${g}</span>`)}</div></div>
<div class="regroup">${rows.map(r => h.html`<div class="piece ${tone(r[group])}" data-group="${r[group]}" data-second-group="${r[second_group]}" data-v="${r[value]}" data-gt="${r[group_total]}" data-st="${r[second_group_total]}"><span>${r[label]}</span><b>${h.format(r[value], format)}</b></div>`)}</div>`;
};
