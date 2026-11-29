// A design-library item copied into a section: a chart (ECharts option) or a block of HTML (table, hero cards).
// At every draw (data or filter change) the section's rows go into the copy's slots (Src/Lib/fill.js); the rest
// of the copy is drawn as written. The page's host-runtime.js (loaded once by App.jsx) resolves the theme
// tokens, adds the hover tooltip and the number formats, so the item looks as it does in the library.
// After drawing, a chart whose text runs past its edge is given the room and drawn again (fit, below). What is
// still cut off, overlapping or hidden is noted on the section (data-faults), each fault with the element, the one
// setting to change and a value to try; npm run shot prints them.
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import {
  BarChart, BoxplotChart, CustomChart, EffectScatterChart, FunnelChart, GaugeChart, HeatmapChart, LineChart, LinesChart, MapChart,
  PieChart, RadarChart, SankeyChart, ScatterChart, TreemapChart,
} from 'echarts/charts';
import {
  AxisPointerComponent, DataZoomComponent, DatasetComponent, GeoComponent, GraphicComponent, GridComponent, LegendComponent,
  MarkAreaComponent, MarkLineComponent, MarkPointComponent, PolarComponent, TitleComponent, TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import { LabelLayout } from 'echarts/features';
import { SVGRenderer } from 'echarts/renderers';
import { codeFormats, fillChart, fillDraw, fillHtml, fmt } from '../Lib/fill.js';
import { renderTemplate } from '../Lib/format.js';
import { devKit } from '../Lib/devkit.js';
import { currentTheme } from '../Lib/theme.js';
import { SectionContext } from './SectionContext.js';

echarts.use([
  BarChart, BoxplotChart, CustomChart, EffectScatterChart, FunnelChart, GaugeChart, HeatmapChart, LineChart, LinesChart, MapChart,
  PieChart, RadarChart, SankeyChart, ScatterChart, TreemapChart,
  AxisPointerComponent, DataZoomComponent, DatasetComponent, GeoComponent, GraphicComponent, GridComponent, LegendComponent,
  MarkAreaComponent, MarkLineComponent, MarkPointComponent, PolarComponent, TitleComponent, TooltipComponent,
  VisualMapComponent, LabelLayout, SVGRenderer,
]);

/** Maps from the design library (Src/Lib/maps/<name>.js, imported by the section that draws one, set window.ItemMaps):
 *  registered once with this page's ECharts before a chart draws (host-runtime.js gives the shapes: ItemHost.maps()). */
const mapsDone = new Set();
function registerMaps() {
  const all = window.ItemHost?.maps?.() ?? {};
  for (const [name, geo] of Object.entries(all)) if (!mapsDone.has(name)) { echarts.registerMap(name, geo); mapsDone.add(name); }
}

const text = (t, metrics) => renderTemplate(String(t ?? ''), metrics ?? {}).segments.map((s) => s.text).join('');

/** A freeform item's drawing library (its pinned script files from the design library), loaded at run time once per
 *  page and shared by every section that draws with it. Resolves when all have loaded, in order. */
const loading = {};
function loadScripts(urls = []) {
  return urls.reduce((ready, url) => ready.then(() => (loading[url] ??= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = url;
    s.onload = ok;
    s.onerror = () => { delete loading[url]; fail(new Error(`could not load ${url} (no internet?)`)); };
    document.head.appendChild(s);
  }))), Promise.resolve());
}

/** Every category label shows: all of them, wrapped to the room each has, turned when they still do not fit.
 *  Only on axes whose labels the section has not set itself (axisLabel.interval, width or rotate). */
function fitCategories(o, width) {
  const axes = (k) => [].concat(o[k] ?? []).filter((a) => a && typeof a === 'object' && a.type === 'category' && Array.isArray(a.data));
  for (const a of axes('xAxis')) {
    const l = a.axisLabel ?? {};
    if (l.interval !== undefined || l.width !== undefined || l.rotate !== undefined || !a.data.length) continue;
    const room = Math.max(30, (width - 90) / a.data.length - 8);
    const longest = Math.max(...a.data.map((d) => String(d && typeof d === 'object' ? d.value : d).length)) * 8;
    a.axisLabel = { ...l, interval: 0, hideOverlap: false };
    if (longest > room * 3) Object.assign(a.axisLabel, { rotate: 35 });
    else if (longest > room) Object.assign(a.axisLabel, { width: room, overflow: 'break', lineHeight: 18 });
  }
  for (const a of axes('yAxis')) if (a.axisLabel?.interval === undefined) a.axisLabel = { ...(a.axisLabel ?? {}), interval: 0 };
}

const axesIn = (v) => [].concat(v ?? []).filter((a) => a && typeof a === 'object');
const squash = (t) => String(t).replace(/\s+/g, '');
const up4 = (n) => Math.ceil(n / 4) * 4;
const cartesian = (o) => Boolean(o.xAxis && o.yAxis && o.grid && !Array.isArray(o.grid));
const GRID_DEFAULT = { left: (w) => 0.15 * w, right: (w) => 0.1 * w, top: () => 65, bottom: () => 80 };   // ECharts' own
/** One side of the grid in px (a number, a percent, or the default). */
function gridSide(grid, side, box) {
  const size = side === 'left' || side === 'right' ? box.width : box.height;
  const v = grid?.[side];
  if (typeof v === 'number') return v;
  return typeof v === 'string' && v.endsWith('%') ? (parseFloat(v) / 100) * size : GRID_DEFAULT[side](size);
}

/** What a chart's texts can be, to name the element of a fault: axis names, category labels, legend entries. */
function partsOf(o) {
  const names = [];
  const cats = [];
  for (const key of ['xAxis', 'yAxis']) {
    const axes = axesIn(o[key]);
    axes.forEach((a, i) => {
      const at = { key, path: axes.length > 1 ? `${key}[${i}]` : key, axis: a };
      if (a.show === false) return;
      if (typeof a.name === 'string' && a.name.trim()) names.push({ text: squash(a.name), ...at });
      if (a.type === 'category' && a.axisLabel?.show !== false && Array.isArray(a.data)) for (const d of a.data) cats.push({ text: squash(d && typeof d === 'object' ? d.value : d), ...at });
    });
  }
  const legend = axesIn(o.legend).some((l) => l.show !== false) ? new Set(axesIn(o.series).map((x) => squash(x.name ?? ''))) : new Set();
  return { names, cats, legend, all: cats.map((c) => c.text) };
}

function whatIs(t, parts) {
  const x = squash(t);
  const whole = parts.cats.find((c) => c.text === x);
  if (whole) return { kind: 'category', ...whole };
  const name = parts.names.find((n) => n.text === x) ?? (x.length >= 5 ? parts.names.find((n) => n.text.includes(x)) : null);   // or one line of a wrapped name
  if (name) return { kind: 'name', ...name };
  if (parts.legend.has(x)) return { kind: 'legend' };
  const line = x.length >= 4 ? parts.cats.find((c) => c.text.includes(x)) : null;   // one line of a wrapped label
  return line ? { kind: 'category', ...line } : { kind: 'label' };
}

/** Texts in the drawn chart that leave the chart's box or overlap each other, and category labels not drawn. */
function drawingFaults(box, parts) {
  const edge = box.getBoundingClientRect();
  const texts = [...box.querySelectorAll('svg text')]
    .map((el) => ({ t: el.textContent.trim(), r: el.getBoundingClientRect(), turned: /matrix\((?!1[ ,]+0[ ,]+0[ ,]+1[ ,])/.test(el.getAttribute('transform') ?? '') }))
    .filter((x) => x.t && x.r.width > 0);
  for (const x of texts) x.is = whatIs(x.t, parts);
  const out = [];
  for (const x of texts) {
    const over = { left: edge.left - x.r.left, right: x.r.right - edge.right, top: edge.top - x.r.top, bottom: x.r.bottom - edge.bottom };
    const side = Object.keys(over).sort((a, b) => over[b] - over[a])[0];
    if (over[side] > 2) out.push({ type: 'cut', ...x, side, by: over[side] });
  }
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (texts[i].turned || texts[j].turned) continue;   // turned labels: their boxes overlap, the words do not
      const a = texts[i].r;
      const b = texts[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 3 && h > 0.5 * Math.min(a.height, b.height)) out.push({ type: 'overlap', a: texts[i], b: texts[j], w, h });
    }
  }
  const bigPct = texts.find((x) => /(\d{1,3}(,\d{3})+|\d{4,})(\.\d+)?%/.test(x.t));
  if (bigPct) out.unshift({ type: 'pct', t: bigPct.t });
  const all = squash(texts.map((x) => x.t).join(''));
  // an axis whose labels the section thinned on purpose (axisLabel.interval above 0) is no fault
  const hidden = parts.cats.filter((c) => c.text && !all.includes(c.text) && !(c.axis.axisLabel?.interval > 0 || typeof c.axis.axisLabel?.interval === 'function'));
  if (hidden.length) out.unshift({ type: 'hidden', n: hidden.length, of: parts.cats.length, is: hidden[0], t: String(hidden[0].axis.data.map((d) => (d && typeof d === 'object' ? d.value : d)).find((d) => squash(d) === hidden[0].text)) });
  return out;
}

/** The width a level axis name has: from where it starts to the chart's right edge, or the whole chart. */
const nameRoom = (f, size) => (f.r.left > size.left ? size.right - f.r.left : size.width) - 12;
const tooWide = (f, size) => f.is.kind === 'name' && !f.turned && (f.side === 'left' || f.side === 'right') && f.r.width > nameRoom(f, size);

/** Gives a chart with a grid the room its cut-off text needs, in the option; true when something changed (the
 *  chart is then drawn again). An axis name wider than its room wraps; a grid that holds only its axis labels
 *  (containLabel) holds the axis names too; any other text gets a wider margin on its side. */
function fit(o, box, faults) {
  if (!cartesian(o)) return false;
  const size = box.getBoundingClientRect();
  const grown = new Set();
  let changed = false;
  for (const f of faults) {
    if (f.type !== 'cut' || f.is.kind === 'legend') continue;
    if (f.is.kind === 'name') {
      const a = f.is.axis;
      if (tooWide(f, size) && !a.name.includes('\n') && /\s/.test(a.name.trim())) {
        const room = Math.floor((nameRoom(f, size) / f.r.width) * f.t.length);   // characters a line holds
        a.name = a.name.trim().split(/\s+/).reduce((lines, w) => {
          if (lines.length && `${lines.at(-1)} ${w}`.length <= room) lines[lines.length - 1] += ` ${w}`;
          else lines.push(w);
          return lines;
        }, []).join('\n');
        changed = true;
        continue;
      }
      if (o.grid.containLabel && o.grid.outerBoundsMode === undefined && o.grid.outerBoundsContain === undefined) {
        Object.assign(o.grid, { containLabel: false, outerBoundsMode: 'same', outerBoundsContain: 'all' });
        changed = true;
        continue;
      }
    }
    const to = Math.ceil(gridSide(o.grid, f.side, size) + f.by + 6);
    if (grown.has(f.side) || to > 0.4 * (f.side === 'left' || f.side === 'right' ? size.width : size.height)) continue;
    o.grid[f.side] = to;
    grown.add(f.side);
    changed = true;
  }
  return changed;
}

/** A fault as one line: the element, what is wrong, and the one setting to change with a value to try. */
function faultLine(f, o, box, id, ownGrid) {
  const size = box.getBoundingClientRect();
  const short = (t, n = 40) => (t.length > n ? `${t.slice(0, n)}...` : t);
  const el = (x) => `${{ name: `the ${x.is.key === 'xAxis' ? 'x' : 'y'}-axis name`, category: `the ${x.is.key === 'xAxis' ? 'x' : 'y'}-axis label`, legend: 'the legend entry', label: 'the label' }[x.is.kind]} "${short(x.t)}"`;
  const grid = (side, extra) => {
    if (!cartesian(o)) {
      const round = axesIn(o.series).some((x) => ['pie', 'gauge', 'radar', 'sunburst'].includes(x.type));
      return round ? "in const chart, on the series, set radius to '55%'" : `in const chart, on the series, set ${side} to ${up4(extra + 16)}`;
    }
    const to = up4(gridSide(o.grid, side, size) + extra + 8);
    if (ownGrid) return `in const chart set grid.${side} to ${to}`;
    const g = Object.fromEntries(['left', 'right', 'top', 'bottom'].map((k) => [k, k === side ? to : Math.round(gridSide(o.grid, k, size))]));
    return `in const chart add grid: { left: ${g.left}, right: ${g.right}, top: ${g.top}, bottom: ${g.bottom}, containLabel: true }`;
  };
  const labels = (is, n) => (is.key === 'xAxis' ? `in const chart set ${is.path}.axisLabel to { interval: 0, rotate: 35 }` : `on the <Item ...> line add height={${up4(n * 26 + 90)}}`);
  if (f.type === 'pct') return `the label "${short(f.t, 30)}" prints a percent on a large number. Fix: in format give that column '$short' (money) or 'comma' (a count)`;
  if (f.type === 'hidden') return `${f.n} of the ${f.of} ${f.is.key === 'xAxis' ? 'x' : 'y'}-axis labels are not shown (e.g. "${short(f.t, 30)}"). Fix: ${labels(f.is, f.of)}`;
  if (f.type === 'cut') {
    const said = `${el(f)} is cut off at the chart's ${f.side} edge by ${Math.ceil(f.by)}px. Fix: `;
    if (tooWide(f, size)) return `${said}give it a shorter name, ${Math.floor((nameRoom(f, size) / f.r.width) * f.t.length)} characters at most: npm run reword -- ${id} --${f.is.key === 'xAxis' ? 'x' : 'y'}-axis "..."`;
    if (f.is.kind === 'legend') return `${said}in const chart set legend.type to 'scroll'`;
    return said + grid(f.side, f.by);
  }
  const [a, b] = f.a.is.kind === 'name' || (f.a.is.kind === 'legend' && f.b.is.kind !== 'name') ? [f.a, f.b] : [f.b, f.a];   // the one to move first
  const said = `${el(a)} overlaps ${el(b)}. Fix: `;
  if (a.is.kind === 'name') {
    const x = a.is.key === 'xAxis';
    if (/^(middle|center)$/.test(a.is.axis.nameLocation ?? '')) return `${said}in const chart set ${a.is.path}.nameGap to ${up4((a.is.axis.nameGap ?? 15) + (x ? f.h : f.w) + 8)}`;
    return said + (x ? grid('right', f.w) : grid('top', f.h));
  }
  if (a.is.kind === 'legend') {
    const low = axesIn(o.legend).some((l) => l.bottom !== undefined || l.top === 'bottom');
    return said + grid(low ? 'bottom' : 'top', f.h);
  }
  if (a.is.kind === 'category' && b.is.kind === 'category') return said + labels(a.is, Array.isArray(a.is.axis.data) ? a.is.axis.data.length : 10);
  return `${said}in const chart, on that series, set labelLayout to { hideOverlap: true }`;
}

/** The faults as lines, one per different fix, eight at most. */
function faultLines(faults, o, box, id, ownGrid) {
  const seen = new Set();
  const out = [];
  for (const f of faults) {
    const line = faultLine(f, o, box, id, ownGrid);
    const fix = line.split('Fix: ')[1];
    if (seen.has(fix)) continue;
    seen.add(fix);
    out.push(line);
  }
  return out.slice(0, 8);
}

/** A table or tiles wider than the room they have (their text is cut off or runs out of the section). */
function htmlFaults(wrap) {
  const section = wrap.closest('section.section');
  const tight = [wrap, ...wrap.querySelectorAll('.lib-scroll, .item-html > *')].find((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2);
  if (!tight || !section) return [];
  const what = wrap.querySelector('table') ? 'the table' : 'the tiles';
  const fix = section.classList.contains('half') ? "in meta delete size: 'half' (full width)"
    : `give its columns shorter words: npm run reword -- ${section.id} --name "<column>=<shorter words>"`;
  return [`${what} is cut off: it needs ${tight.scrollWidth}px and has ${tight.clientWidth}px. Fix: ${fix}`];
}

function note(el, problems) {
  const section = el?.closest('section.section');
  if (!section) return;
  if (problems.length) section.dataset.faults = problems.join(' | ');
  else delete section.dataset.faults;
}

/** A chart's values as text for screen readers: a visually hidden table of the rows it draws, one column per slot
 *  column (or the `table` list), headed by the reader's words (`names`) and printed in the column's format. */
function ChartTable({ rows, slots, names, format, columns, caption }) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const have = new Set(rows.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : [])));
  const cols = (columns ?? [...new Set(Object.values(slots ?? {}).flatMap((v) => [].concat(v)))]).filter((c) => typeof c === 'string' && have.has(c));
  if (!cols.length) return null;
  const head = (c) => names?.[c] ?? c.replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase());
  return (
    <table className="sr-only">
      {caption && <caption>{caption}</caption>}
      <thead><tr>{cols.map((c) => <th key={c} scope="col">{head(c)}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{r?.[c] === null || r?.[c] === undefined ? '' : fmt(r[c], format?.[c] ?? format?.['*'] ?? '')}</td>)}</tr>)}
      </tbody>
    </table>
  );
}

/** A section's own hover text (a tooltip formatter function on the chart or on a series, a readout in words) is kept:
 *  the page's runtime puts its own readout in while it prepares the option, and it must not replace the section's. */
const ownTip = (t) => (t && typeof t === 'object' && !Array.isArray(t) && typeof t.formatter === 'function' ? t.formatter : null);
function ownTips(o) {
  return { top: [].concat(o.tooltip ?? []).map(ownTip), series: [].concat(o.series ?? []).map((s) => ownTip(s?.tooltip)) };
}
function keepTips(o, saved) {
  [].concat(o.tooltip ?? []).forEach((t, i) => { if (saved.top[i] && t && typeof t === 'object') t.formatter = saved.top[i]; });
  const list = [].concat(o.series ?? []);
  saved.series.forEach((f, i) => { if (f && list[i]) list[i].tooltip = { ...(list[i].tooltip ?? {}), formatter: f }; });
}

/**
 * use: the library id it was copied from (CT-34 ...), or own-chart / own-html.
 * chart: ECharts option with "slot" marks; html: the item's HTML block; css, script: its own styles and script.
 * rows: the section's data rows; slots, names, format: the wiring (Src/Lib/fill.js); metrics: for {metric|format} in basis and html.
 * keyHtml: a hand-written legend under the chart; basis: the line under it; height: the chart's height in px.
 * A freeform item (any drawing library) gives draw instead of chart or html: draw(el, data, theme) empties el and draws
 * data ({ names, figures, rows }, rows keyed by slot name; template gives its shape) with the page theme's resolved tokens;
 * scripts: its library's files, loaded once. It is called again at every data or filter change, theme change and resize.
 * chart may also be a function (rows, metrics) returning the option: a readout in words (tooltip.formatter) built from
 * the rows, a series per chosen group. html may also be a function of the metrics returning the block (a text item
 * whose sentences switch with the numbers). A section's own tooltip formatter is kept as written.
 * Every chart is an image to a screen reader, described by the section's title and the basis line, with its values in
 * a visually hidden table (table: the columns to list, default the slot columns). Hover readouts carry class chart-tip.
 */
export default function Item({ use, chart, html, css, script, rows, slots, names, format, metrics, keyHtml, basis, height, draw, template, scripts, table }) {
  const section = useContext(SectionContext);
  const wiring = useMemo(() => ({ slots, names, format }), [slots, names, format]);
  const todo = Object.entries(slots ?? {}).filter(([, v]) => v === null).map(([k]) => k);   // MANUAL: not filled yet
  const box = useRef(null);
  const wrap = useRef(null);
  const instance = useRef(null);
  const drawBox = useRef(null);
  const missing = !Array.isArray(rows);
  const themeName = currentTheme()?.name;
  // a section on a page not shown (a hidden tab) has no size: it is drawn when it is shown, never at zero width
  const [shown, setShown] = useState(0);
  const waiting = useRef(false);   // new data arrived while hidden: draw it when shown

  useLayoutEffect(() => {   // a freeform item: its draw function, with this draw's rows keyed by slot name
    const el = drawBox.current;
    if (!draw || missing || !el) return undefined;
    let gone = false;
    let frame = 0;
    if (!el._holder) {
      el._holder = document.createElement('div');
      el._holder.className = 'draw-holder';
      el._holder.style.cssText = 'position:absolute;inset:0;';
      el.appendChild(el._holder);
    }
    const filled = fillDraw(template, rows, wiring);
    el.dataset.rows = String(filled.data.rows.length);   // what was drawn, for a quick look (npm run shot, the browser)
    const run = () => {
      if (gone || !el.clientWidth) return;   // hidden: drawn by the resize below once it is shown
      try {
        draw(el._holder, filled.data, window.ItemHost.drawTheme(el));
        note(el, filled.problems);
      } catch (e) {
        note(el, [...filled.problems, `the draw function failed: ${e.message}. Fix: edit function draw in the section file`]);
      }
    };
    loadScripts(scripts).then(run, (e) => note(el, [e.message]));
    let size = '';
    const ro = new ResizeObserver(() => {   // a new size: draw again (once it settles)
      const now = `${el.clientWidth}x${el.clientHeight}`;
      if (now === size) return;
      size = now;
      clearTimeout(frame);
      frame = setTimeout(() => loadScripts(scripts).then(run, () => {}), 60);
    });
    ro.observe(el);
    return () => { gone = true; clearTimeout(frame); ro.disconnect(); };
  }, [draw, template, scripts, rows, wiring, missing, themeName]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!chart || missing) return undefined;
    const el = box.current;
    const theme = `item-${currentTheme()?.name ?? 'page'}`;
    let c = null;
    const start = () => {   // made once the box has a size (a hidden tab's chart waits until it is shown)
      if (c || !el.clientWidth) return;
      echarts.registerTheme(theme, window.ItemHost.theme());
      c = echarts.init(el, theme, { renderer: 'svg' });
      el._chart = c;   // ItemEngine.chart(el), for item scripts
      instance.current = c;
      setShown((n) => n + 1);
    };
    const ro = new ResizeObserver(() => {
      if (!c) return start();
      if (!el.clientWidth) return undefined;   // just hidden: nothing to draw at no size
      if (waiting.current) {
        waiting.current = false;
        setShown((n) => n + 1);
      } else c.resize();
      return undefined;
    });
    ro.observe(el);
    start();
    return () => {
      ro.disconnect();
      c?.dispose();
      instance.current = null;
    };
  }, [chart, missing, currentTheme()?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const c = instance.current;
    if (!c || !chart || missing) return;
    if (!box.current.clientWidth) {   // hidden now: fitting labels to no width would turn them; wait until shown
      waiting.current = true;
      return;
    }
    const option = typeof chart === 'function' ? chart(rows, metrics) : JSON.parse(JSON.stringify(chart));
    const problems = fillChart(option, rows, wiring);
    fitCategories(option, box.current.clientWidth);
    registerMaps();
    const tips = ownTips(option);
    codeFormats(window.ItemHost.prepare(option, box.current));
    keepTips(option, tips);
    if (option.tooltip && !Array.isArray(option.tooltip) && option.tooltip.show !== false) option.tooltip.className = 'chart-tip';   // the hover readout, for npm run probe
    c.setOption(option, { notMerge: true });
    const parts = partsOf(option);
    const ownGrid = typeof chart !== 'function' && Boolean(chart.grid);
    let rounds = 0;
    const check = () => {
      const el = box.current;
      if (!el || !el.clientWidth) return;   // hidden: looked at again once shown
      const faults = drawingFaults(el, parts);
      if (rounds < 3 && faults.length && fit(option, el, faults)) {   // room made: draw again, then look again
        rounds += 1;
        setTimeout(() => { if (!c.isDisposed()) c.setOption(option, { notMerge: true }); }, 0);   // not inside ECharts' own draw
        return;
      }
      note(el, [...problems, ...faultLines(faults, option, el, el.closest('section.section')?.id ?? '<section id>', ownGrid)]);
    };
    c.off('finished');
    c.on('finished', check);
    check();
  }, [chart, rows, wiring, metrics, missing, shown]);

  const filled = useMemo(() => {
    if (!html || missing) return null;
    const K = import.meta.env.DEV && /^LY-/.test(use) ? devKit() : null;   // dev page: a text item's sentences are marked once it is filled
    if (K) return K.markFilled(fillHtml(K.textMarkup(html, metrics ?? {}), rows, wiring, (t) => K.text(t, metrics)));
    const markup = typeof html === 'function' ? html(metrics ?? {}) : html;
    return fillHtml(markup, rows, wiring, (t) => text(t, metrics));
  }, [html, rows, wiring, metrics, missing]);   // eslint-disable-line react-hooks/exhaustive-deps -- use: the item's id, fixed

  useEffect(() => {
    if (!filled) return;
    note(wrap.current, [...filled.problems, ...htmlFaults(wrap.current)]);
    window.ItemHost?.tableTips();
    if (script) {
      try {
        new Function(script)();   // eslint-disable-line no-new-func -- the item's own script, copied with it
      } catch (e) {
        console.warn(`${use}: its script failed: ${e.message}`);
      }
    }
  }, [filled, script, use]);

  if (missing) return <div className="section-error">This section's data has no rows (its analytic must return data: {'{'} rows: [...] {'}'}).</div>;
  const style = height ? { '--chart-height': `${height}px` } : undefined;
  const described = [section?.title, basis && text(basis, metrics)].filter(Boolean).map((t) => String(t).replace(/[.\s]+$/, '')).join('. ') + '.';
  return (
    <div data-item={use} style={style} ref={wrap}>
      {css && <style>{css}</style>}
      {/* data-a11y="own": described here (title, basis line, hidden table), so the page's engine leaves it alone */}
      {chart && <div className="chart" data-echart="" data-a11y="own" ref={box} role="img" aria-label={described} />}
      {draw && <div className="chart" data-draw={use} data-a11y="own" ref={drawBox} role="img" aria-label={described} />}
      {(chart || draw) && <ChartTable rows={rows} slots={slots} names={names} format={format} columns={table} caption={section?.title} />}
      {(chart || draw) && keyHtml && <div className="key" dangerouslySetInnerHTML={{ __html: keyHtml }} />}
      {filled && <div className="item-html" dangerouslySetInnerHTML={{ __html: filled.html }} />}
      {basis && <p className="basis">{text(basis, metrics)}</p>}
      {todo.length > 0 && <p className="item-todo">Not filled yet: {todo.join(', ')}. This part shows the library's sample data until it is set in the section file.</p>}
    </div>
  );
}
