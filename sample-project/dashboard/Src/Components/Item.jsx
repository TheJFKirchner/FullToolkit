// A section's visual: its visual script (Src/Sections/sN_<name>.visual.js, imported with ?raw) run on the section's rows
// by the page's host-runtime.js (ItemHost.drawVisual), again on every rows change (every filter change) and theme
// change. The script returns an ECharts option, a draw function or HTML (design-library/support/chart-scripts.md).
// After a chart draws, text that runs past its edge is given room; what is still cut off, overlapping or hidden is noted
// on the section (data-faults) with the one setting to change in the script. The runtime writes the script's checks
// on the box (data-checks). npm run shot prints both.
// A text item (LY-10 to LY-15) passes html (a function of the metrics) instead of script.
import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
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
import { fillHtml } from '../Lib/fill.js';
import { fillNotes, NOTES, NOTE_TOKEN } from '../Lib/commentary.js';
import { renderTemplate } from '../Lib/format.js';
import { devKit } from '../Lib/devkit.js';
import { currentTheme } from '../Lib/theme.js';
import { SectionContext } from './SectionContext.js';
import { cardFrames, motions } from 'virtual:page-files';

echarts.use([
  BarChart, BoxplotChart, CustomChart, EffectScatterChart, FunnelChart, GaugeChart, HeatmapChart, LineChart, LinesChart, MapChart,
  PieChart, RadarChart, SankeyChart, ScatterChart, TreemapChart,
  AxisPointerComponent, DataZoomComponent, DatasetComponent, GeoComponent, GraphicComponent, GridComponent, LegendComponent,
  MarkAreaComponent, MarkLineComponent, MarkPointComponent, PolarComponent, TitleComponent, TooltipComponent,
  VisualMapComponent, LabelLayout, SVGRenderer,
]);

const host = () => window.ItemHost;

/** Maps (Src/Lib/maps/<name>.js, imported by the section file, set window.ItemMaps): registered once with this page's ECharts. */
const mapsDone = new Set();
function registerMaps() {
  const all = host()?.maps?.() ?? {};
  for (const [name, geo] of Object.entries(all)) if (!mapsDone.has(name)) { echarts.registerMap(name, geo); mapsDone.add(name); }
}

/** [[C2]] among the sentences a visual script returned as HTML: replaced by that note's words, wrapped in data-note
 *  (dev mode: marked red, hover id: source, click to reword). A token with no note stays as typed. */
function fillVisualNotes(root) {
  const K = import.meta.env.DEV ? devKit() : null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (/\[\[C\d+\]\]/.test(n.nodeValue) && !n.parentElement?.closest('script, style')) hits.push(n);
  for (const n of hits) {
    if (K?.markNotesIn) { K.markNotesIn(n); continue; }
    const frag = document.createDocumentFragment();
    let last = 0;
    const v = n.nodeValue;
    for (const m of v.matchAll(NOTE_TOKEN)) {
      if (m.index > last) frag.append(v.slice(last, m.index));
      if (NOTES[m[1]]) {
        const sp = document.createElement('span');
        sp.setAttribute('data-note', m[1]);
        sp.textContent = NOTES[m[1]].commentary;
        frag.append(sp);
      } else frag.append(m[0]);
      last = m.index + m[0].length;
    }
    frag.append(v.slice(last));
    n.replaceWith(frag);
  }
}

/** The card frame chosen for a section (its own line in the page map's card_frames, else card_frame): its name goes on
 *  every top-level .lib-card box (a hero card's, a table's) as data-card-frame, after each draw (the frame's css is scoped to
 *  that attribute). A section holding a framed box gets data-framed, so its own panel border drops (styles.css) and the box
 *  is not double-boxed. */
function frameCards(root, id) {
  const has = Object.prototype.hasOwnProperty.call(cardFrames.sections, id);
  const name = has ? cardFrames.sections[id] : cardFrames.default;
  let framed = false;
  for (const c of root.querySelectorAll('.lib-card')) {
    if (c.parentElement?.closest('.lib-card')) continue;
    if (name) { c.setAttribute('data-card-frame', name); framed = true; } else c.removeAttribute('data-card-frame');
  }
  const sec = root.closest?.('section.section');
  if (sec) { if (framed) sec.setAttribute('data-framed', ''); else sec.removeAttribute('data-framed'); }
}

/** A chart drawn outside a section (a masthead box that names a section): the page's ECharts and maps given to the host. */
export function giveEcharts(H) {
  H.echarts = echarts;
  registerMaps();
}

const text = (t, metrics) => fillNotes(renderTemplate(String(t ?? ''), metrics ?? {}).segments.map((s) => s.text).join(''));

/** A freeform visual's library (its header's // loads: urls), loaded once per page, in order. */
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

const list = (v) => [].concat(v ?? []).filter((a) => a && typeof a === 'object');
const squash = (t) => String(t).replace(/\s+/g, '');
const up4 = (n) => Math.ceil(n / 4) * 4;
const catValue = (d) => (d && typeof d === 'object' ? d.value : d);

/** Every category label shows: wrapped to its room, turned when it still does not fit. Only on axes whose labels the
 *  script has not set itself (axisLabel.interval, width or rotate). A patch for setOption, or null. */
function categoryPatch(raw, width) {
  let changed = false;
  const patch = {};
  for (const key of ['xAxis', 'yAxis']) {
    const axes = list(raw[key]);
    patch[key] = axes.map((a) => {
      const l = a.axisLabel ?? {};
      if (a.type !== 'category' || !Array.isArray(a.data) || !a.data.length) return {};
      if (key === 'yAxis') {
        if (l.interval !== undefined) return {};
        changed = true;
        return { axisLabel: { interval: 0 } };
      }
      if (l.interval !== undefined || l.width !== undefined || l.rotate !== undefined) return {};
      const room = Math.max(30, (width - 90) / a.data.length - 8);
      const longest = Math.max(...a.data.map((d) => String(catValue(d)).length)) * 8;
      changed = true;
      if (longest > room * 3) return { axisLabel: { interval: 0, hideOverlap: false, rotate: 35 } };
      if (longest > room) return { axisLabel: { interval: 0, hideOverlap: false, width: room, overflow: 'break', lineHeight: 18 } };
      return { axisLabel: { interval: 0, hideOverlap: false } };
    });
  }
  return changed ? patch : null;
}

/** A chart's texts, to name the element of a fault: axis names, category labels, legend entries (from the script's option). */
function partsOf(o) {
  const names = [];
  const cats = [];
  for (const key of ['xAxis', 'yAxis']) {
    const axes = list(o[key]);
    axes.forEach((a, i) => {
      const at = { key, index: i, path: axes.length > 1 ? `${key}[${i}]` : key, axis: a };
      if (a.show === false) return;
      if (typeof a.name === 'string' && a.name.trim()) names.push({ text: squash(a.name), ...at });
      if (a.type === 'category' && a.axisLabel?.show !== false && Array.isArray(a.data)) for (const d of a.data) cats.push({ text: squash(catValue(d)), ...at });
    });
  }
  const legend = list(o.legend).some((l) => l.show !== false) ? new Set(list(o.series).map((x) => squash(x.name ?? ''))) : new Set();
  return { names, cats, legend };
}

function whatIs(t, parts) {
  const x = squash(t);
  const whole = parts.cats.find((c) => c.text === x);
  if (whole) return { kind: 'category', ...whole };
  const name = parts.names.find((n) => n.text === x) ?? (x.length >= 5 ? parts.names.find((n) => n.text.includes(x)) : null);
  if (name) return { kind: 'name', ...name };
  if (parts.legend.has(x)) return { kind: 'legend' };
  const line = x.length >= 4 ? parts.cats.find((c) => c.text.includes(x)) : null;
  return line ? { kind: 'category', ...line } : { kind: 'label' };
}

/** Texts in the drawn chart that leave its box or overlap each other, and category labels not drawn. */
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
      if (texts[i].turned || texts[j].turned) continue;
      const a = texts[i].r;
      const b = texts[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 3 && h > 0.5 * Math.min(a.height, b.height)) out.push({ type: 'overlap', a: texts[i], b: texts[j], w, h });
    }
  }
  const all = squash(texts.map((x) => x.t).join(''));
  const hidden = parts.cats.filter((c) => c.text && !all.includes(c.text) && !(c.axis.axisLabel?.interval > 0 || typeof c.axis.axisLabel?.interval === 'function'));
  if (hidden.length) out.unshift({ type: 'hidden', n: hidden.length, of: parts.cats.length, is: hidden[0], t: String(hidden[0].axis.data.map(catValue).find((d) => squash(d) === hidden[0].text)) });
  return out;
}

const GRID_DEFAULT = { left: (w) => 0.15 * w, right: (w) => 0.1 * w, top: () => 65, bottom: () => 80 };
function gridSide(grid, side, box) {
  const size = side === 'left' || side === 'right' ? box.width : box.height;
  const v = grid?.[side];
  if (typeof v === 'number') return v;
  return typeof v === 'string' && v.endsWith('%') ? (parseFloat(v) / 100) * size : GRID_DEFAULT[side](size);
}
const nameRoom = (f, size) => (f.r.left > size.left ? size.right - f.r.left : size.width) - 12;
const tooWide = (f, size) => f.is.kind === 'name' && !f.turned && (f.side === 'left' || f.side === 'right') && f.r.width > nameRoom(f, size);

/** Room for cut-off text, as a setOption patch (merged into the drawn chart), or null. A too-wide axis name wraps; a
 *  grid holding only its axis labels (containLabel) holds the names too; any other text gets a wider margin. */
function fitPatch(raw, drawn, box, faults) {
  const grids = list(drawn.grid);
  if (grids.length !== 1 || !list(drawn.xAxis).length || !list(drawn.yAxis).length) return null;
  const size = box.getBoundingClientRect();
  const grid = {};
  const axes = { xAxis: list(raw.xAxis).map(() => ({})), yAxis: list(raw.yAxis).map(() => ({})) };
  const grown = new Set();
  let changed = false;
  for (const f of faults) {
    if (f.type !== 'cut' || f.is.kind === 'legend') continue;
    if (f.is.kind === 'name') {
      const a = f.is.axis;
      if (tooWide(f, size) && !a.name.includes('\n') && /\s/.test(a.name.trim())) {
        const room = Math.floor((nameRoom(f, size) / f.r.width) * f.t.length);
        axes[f.is.key][f.is.index].name = a.name.trim().split(/\s+/).reduce((ls, w) => {
          if (ls.length && `${ls.at(-1)} ${w}`.length <= room) ls[ls.length - 1] += ` ${w}`;
          else ls.push(w);
          return ls;
        }, []).join('\n');
        changed = true;
        continue;
      }
      const g = list(raw.grid)[0];
      if (g?.containLabel && g.outerBoundsMode === undefined && !grid.outerBoundsMode) {
        Object.assign(grid, { containLabel: false, outerBoundsMode: 'same', outerBoundsContain: 'all' });
        changed = true;
        continue;
      }
    }
    const to = Math.ceil(gridSide(grids[0], f.side, size) + f.by + 6);
    if (grown.has(f.side) || to > 0.4 * (f.side === 'left' || f.side === 'right' ? size.width : size.height)) continue;
    grid[f.side] = to;
    grown.add(f.side);
    changed = true;
  }
  return changed ? { grid, ...axes } : null;
}

/** A fault as one line: the element, what is wrong, and the one setting to change in the visual script. */
function faultLine(f, raw, drawn, box, file) {
  const size = box.getBoundingClientRect();
  const short = (t, n = 40) => (t.length > n ? `${t.slice(0, n)}...` : t);
  const el = (x) => `${{ name: `the ${x.is.key === 'xAxis' ? 'x' : 'y'}-axis name`, category: `the ${x.is.key === 'xAxis' ? 'x' : 'y'}-axis label`, legend: 'the legend entry', label: 'the label' }[x.is.kind]} "${short(x.t)}"`;
  const grid = (side, extra) => {
    if (list(drawn.grid).length !== 1) {
      const round = list(raw.series).some((x) => ['pie', 'gauge', 'radar', 'sunburst'].includes(x.type));
      return round ? `in ${file}, on the series, set radius to '55%'` : `in ${file}, on the series, set ${side} to ${up4(extra + 16)}`;
    }
    return `in ${file} set grid.${side} to ${up4(gridSide(list(drawn.grid)[0], side, size) + extra + 8)}`;
  };
  const labels = (is, n) => (is.key === 'xAxis' ? `in ${file} set ${is.path}.axisLabel to { interval: 0, rotate: 35 }` : `on the <Item ...> line of the section file add height={${up4(n * 26 + 90)}}`);
  if (f.type === 'hidden') return `${f.n} of the ${f.of} ${f.is.key === 'xAxis' ? 'x' : 'y'}-axis labels are not shown (e.g. "${short(f.t, 30)}"). Fix: ${labels(f.is, f.of)}`;
  if (f.type === 'cut') {
    const said = `${el(f)} is cut off at the chart's ${f.side} edge by ${Math.ceil(f.by)}px. Fix: `;
    if (tooWide(f, size)) return `${said}give it a shorter name in ${file}, ${Math.floor((nameRoom(f, size) / f.r.width) * f.t.length)} characters at most`;
    if (f.is.kind === 'legend') return `${said}in ${file} set legend.type to 'scroll'`;
    return said + grid(f.side, f.by);
  }
  const [a, b] = f.a.is.kind === 'name' || (f.a.is.kind === 'legend' && f.b.is.kind !== 'name') ? [f.a, f.b] : [f.b, f.a];
  const said = `${el(a)} overlaps ${el(b)}. Fix: `;
  if (a.is.kind === 'name') {
    const x = a.is.key === 'xAxis';
    if (/^(middle|center)$/.test(a.is.axis.nameLocation ?? '')) return `${said}in ${file} set ${a.is.path}.nameGap to ${up4((a.is.axis.nameGap ?? 15) + (x ? f.h : f.w) + 8)}`;
    return said + (x ? grid('right', f.w) : grid('top', f.h));
  }
  if (a.is.kind === 'legend') return said + grid(list(raw.legend).some((l) => l.bottom !== undefined || l.top === 'bottom') ? 'bottom' : 'top', f.h);
  if (a.is.kind === 'category' && b.is.kind === 'category') return said + labels(a.is, Array.isArray(a.is.axis.data) ? a.is.axis.data.length : 10);
  return `${said}in ${file}, on that series, set labelLayout to { hideOverlap: true }`;
}

function faultLines(faults, raw, drawn, box, file) {
  const seen = new Set();
  const out = [];
  for (const f of faults) {
    const line = faultLine(f, raw, drawn, box, file);
    const fix = line.split('Fix: ')[1];
    if (seen.has(fix)) continue;
    seen.add(fix);
    out.push(line);
  }
  return out.slice(0, 8);
}

/** A table or tiles wider than their room. */
function htmlFaults(wrap, file) {
  const section = wrap?.closest('section.section');
  const tight = wrap && [wrap, ...wrap.querySelectorAll('.lib-scroll, .visual-out > *, .item-html > *')].find((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2);
  if (!tight || !section) return [];
  const what = wrap.querySelector('table') ? 'the table' : 'the tiles';
  const fix = section.classList.contains('half') ? "in meta delete size: 'half' (full width)" : `give its columns shorter words in ${file}`;
  return [`${what} is cut off: it needs ${tight.scrollWidth}px and has ${tight.clientWidth}px. Fix: ${fix}`];
}

function note(el, problems) {
  const section = el?.closest('section.section');
  if (!section) return;
  if (problems.length) section.dataset.faults = problems.join(' | ');
  else delete section.dataset.faults;
}

/**
 * use: the library id it was copied from (CT-34 ...), for the wrapper data-item (its css is scoped to it).
 * script: the visual script's text (import visual from './sN_<name>.visual.js?raw'); rows: the section's rows, given to
 * the script as the rows of its file (the section id). css, js: the item's own styles and script (js runs once, after
 * the first draw; it listens for item:draw itself). keyHtml: a legend under the chart; basis: the line under it;
 * height: a chart's height in px. file: the script's file name when it is not <section id>.visual.js (LY-15's note:
 * sN_<name>.visual-2.js).
 */
export default function Item({ use, script, file: fileName, rows, css, js, keyHtml, basis, height, html, metrics }) {
  const section = useContext(SectionContext);
  const box = useRef(null);
  const wrap = useRef(null);
  const state = useRef({ waiting: false, ran: false, size: '' });
  const missing = !Array.isArray(rows);
  const themeName = currentTheme()?.name;
  const motion = motions.sections[section?.id];   // the page map's "motion" line: the runtime plays it once, as the box first comes into view (never again on a filter redraw: the box stays armed)
  // a visual's own css (its `export const css`) is injected, scoped to its box, by the runtime's drawVisual; the css prop is the older way (a section made before) and is used only when the visual file has none
  const ownCss = typeof script === 'string' && !!host()?.core?.cssOf?.(script);
  const file = `Src/Sections/${fileName || `${section?.id || 'sN_name'}.visual.js`}`;

  useLayoutEffect(() => {
    const el = box.current;
    const H = host();
    if (!el || typeof script !== 'string' || missing || !H) return undefined;
    const hd = H.header(script);
    const files = { [section?.id || hd.file]: rows };
    let gone = false;
    const draw = () => {
      if (gone) return;
      H.echarts = echarts;
      registerMaps();
      const pre = H.run(script, files);   // what the script returns (no drawing): its kind, and the option as written
      const kind = pre.error ? 'fail' : H.core.kindOf(pre.out);
      el.classList.toggle('chart', kind === 'option' || kind === 'draw');
      if (kind !== 'html' && kind !== 'fail' && !el.clientWidth) { state.current.waiting = true; return; }   // a hidden tab: drawn once shown
      state.current.waiting = false;
      H.drawVisual(el, script, files);
      if (kind === 'html') fillVisualNotes(el);
      frameCards(el, section?.id);
      el.dataset.rows = String(rows.length);
      el.dataset.drawn = String(Number(el.dataset.drawn ?? 0) + 1);
      if (js && !state.current.ran) {
        state.current.ran = true;
        try { new Function(js)(); } catch (e) { console.warn(`${use}: its script failed: ${e.message}`); }   // eslint-disable-line no-new-func
      }
      if (kind === 'html') { note(el, htmlFaults(wrap.current, file)); return; }
      if (kind !== 'option') { note(el, []); return; }
      const c = el._chart;
      if (!c) return;
      const raw = pre.out;
      const parts = partsOf(raw);
      const cats = categoryPatch(raw, el.clientWidth);
      if (cats) c.setOption(cats);
      let rounds = 0;
      const look = () => {
        if (gone || c.isDisposed() || !el.clientWidth) return;
        const faults = drawingFaults(el, parts);
        const patch = rounds < 3 && faults.length ? fitPatch(raw, c.getOption(), el, faults) : null;
        if (patch) {
          rounds += 1;
          setTimeout(() => { if (!c.isDisposed()) c.setOption(patch); }, 0);   // not inside ECharts' own draw
          return;
        }
        note(el, faultLines(faults, raw, c.getOption(), el, file));
      };
      c.on('finished', look);
    };
    loadScripts(hd.loads).then(draw, (e) => note(el, [e.message]));
    const ro = new ResizeObserver(() => {
      const now = `${el.clientWidth}x${el.clientHeight}`;
      if (now === state.current.size) return;
      state.current.size = now;
      if (!el.clientWidth) return;
      if (state.current.waiting) loadScripts(hd.loads).then(draw, () => {});
      else el._chart?.resize();
    });
    ro.observe(el);
    return () => { gone = true; ro.disconnect(); };
  }, [script, rows, missing, themeName]); // eslint-disable-line react-hooks/exhaustive-deps

  const filled = useMemo(() => {   // a text item
    if (!html || missing) return null;
    const K = import.meta.env.DEV && /^LY-/.test(use) ? devKit() : null;
    if (K) return K.markFilled(fillHtml(K.textMarkup(html, metrics ?? {}), rows, {}, (t) => K.noteMarked(K.text(t, metrics))));
    return fillHtml(typeof html === 'function' ? html(metrics ?? {}) : html, rows, {}, (t) => text(t, metrics));
  }, [html, rows, metrics, missing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!filled) return;
    host()?.tableTips();
    if (js) {
      try { new Function(js)(); } catch (e) { console.warn(`${use}: its script failed: ${e.message}`); }   // eslint-disable-line no-new-func
    }
  }, [filled, js, use]);

  if (missing) return <div className="section-error">This section's data has no rows (its analytic must return data: {'{'} rows: [...] {'}'}).</div>;
  const style = height ? { '--chart-height': `${height}px` } : undefined;
  return (
    <div data-item={use} style={style} ref={wrap}>
      {css && !ownCss && <style>{css}</style>}
      {typeof script === 'string' && <div data-visual="" data-visual-file={file.replace(/^Src\/Sections\//, '')} ref={box}
        {...(motion ? { 'data-motion': motion.kind, ...(Object.keys(motion.settings).length ? { 'data-motion-settings': JSON.stringify(motion.settings) } : {}) } : {})} />}
      {typeof script === 'string' && keyHtml && <div className="key" dangerouslySetInnerHTML={{ __html: keyHtml }} />}
      {filled && <div className="item-html" dangerouslySetInnerHTML={{ __html: filled.html }} />}
      {basis && <p className="basis">{text(basis, metrics)}</p>}
    </div>
  );
}
