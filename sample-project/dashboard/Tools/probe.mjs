// npm run probe -- <steps.json> [--url <page>]        npm run probe -- --hover-all
// Drives the dashboard in a headless Chrome or Edge as a reader would (real clicks, keys and mouse moves), for testing
// filters, tabs, menus and hover readouts, and prints what each step read, then the page errors (console errors,
// uncaught exceptions, failed requests; a run with any is not clean, exit code 2). Uses the running npm run dev, or
// starts its own and stops it afterwards. --url opens another page (an exported report file) instead.
// steps.json: { "width": 1280, "height": 900, "hash": "tab=trend", "steps": [ ... ] }, each step one of:
//   { "click": "<css selector>" }        a real mouse click on the element's middle (scrolled into view first)
//   { "key": "ArrowDown" }               a key press on the element with the focus (Enter, Escape, Tab, Home, " " ...)
//   { "type": "text" }                   types text into the element with the focus
//   { "hash": "tab=states&region=West" } sets the page address's hash (tab and filters), then settles
//   { "settle": true }                   waits until no section is loading or refreshing (and 300 ms more)
//   { "read": "<js expression>", "as": "name" }   the expression's value, in the output under name
//   { "hover": "charts", "as": "name" }  moves the mouse onto a mark well inside every chart on the tab shown (ECharts,
//                                         a map, freeform drawings in SVG, D3 or canvas) and reads the readout each
//                                         shows: the middle point of a line, the middle bar; with a filter set, a mark
//                                         of the chosen value when the chart has one (a map: the chosen state, else
//                                         one at full colour). A readout that is empty, "undefined", a raw list of
//                                         numbers or unfilled template text is flagged.
//   { "shot": "<file.png>", "full": true, "width": 600 }   a picture (full page: the whole height); width resizes first
//   { "wait": 500 }                      milliseconds
//   { "visuals": true, "as": "name" }    every visual drawn: its rows, how often drawn, a chart's category labels and
//                                         points per series, a table's rows (a filter change shows as a redraw)
// After the steps it prints every visual's checks (the runtime's data-checks), one "check:" line each.
// --hover-all: no steps file; hovers every chart on every tab with nothing chosen, then with a value of the most
// specific dashboard-wide choice filter (a "within" child brings its parent), then with the middle third of each
// number range filter.
// A step that fails (no element) stops the run; the output says which and why.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './py.mjs';
import { browsers, connect, devPage, pageErrors, sleep, stopDev } from './cdp.mjs';

const argv = process.argv.slice(2);
const at = argv.indexOf('--url');
const given = at >= 0 ? argv[at + 1] : null;
const hoverAll = argv.includes('--hover-all');
const file = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--url');
if (!file && !hoverAll) {
  console.log('npm run probe -- <steps.json> [--url <page>]   or   npm run probe -- --hover-all   (see the top of Tools/probe.mjs)');
  process.exit(1);
}
const plan = file ? JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')) : { steps: [] };

// --hover-all: the tabs from Src/Sections/index.js; the filter values from the page's own /api/meta (read once open)
function tabsOf() {
  const src = fs.readFileSync(path.join(ROOT, 'Src', 'Sections', 'index.js'), 'utf8');
  return [.../export\s+const\s+tabs\s*=\s*\[([\s\S]*?)\]/.exec(src)?.[1].matchAll(/id\s*:\s*['"]([^'"]+)['"]/g) ?? []].map((m) => m[1]);
}
const META = `fetch('/api/meta').then((r) => r.json()).then((m) => Object.fromEntries(Object.entries(m.filters || {}).map(([k, f]) => [k, { type: f.type, tab: f.tab, section: f.section, within: f.within, options: f.options, range: f.range }]))).catch(() => ({}))`;
function hoverAllSteps(filters) {
  const tabs = tabsOf();
  const hash = (extra) => (t) => [t ? `tab=${t}` : '', extra].filter(Boolean).join('&');
  const choices = [];
  const wide = Object.entries(filters).filter(([, f]) => !f.tab && !f.section);
  const child = wide.find(([, f]) => f.type === 'choice' && f.within && (f.options || []).length > 1);
  const one = child ?? wide.find(([, f]) => f.type === 'choice' && (f.options || []).length > 1);
  if (one) {
    const [n, f] = one;
    const v = f.options[Math.min(f.options.length - 1, Math.ceil((f.options.length - 1) / 2))];
    choices.push([`${n}=${v}`, `${n}=${encodeURIComponent(v)}`]);
  }
  for (const [n, f] of wide.filter(([, x]) => x.type === 'range' && x.range && x.range[0] !== null && x.range[1] > x.range[0])) {
    const [lo, hi] = f.range;
    const third = (hi - lo) / 3;
    const v = `${+(lo + third).toPrecision(4)}..${+(hi - third).toPrecision(4)}`;
    choices.push([`${n}=${v}`, `${n}=${v}`]);
  }
  const steps = [];
  for (const [label, extra] of [['nothing chosen', ''], ...choices]) {
    for (const t of tabs.length ? tabs : [null]) {
      steps.push({ hash: hash(extra)(t) });
      steps.push({ hover: 'charts', as: `${t ?? 'page'}, ${label}` });
    }
  }
  return steps;
}

// In the page: one mark of every chart shown, as a point in the chart's box, well inside the plot (never a line's
// first point, which sits on the plot's left edge where the mouse can land just outside it). ECharts: the middle item
// of the first series that takes hover, or the item of a chosen value; a map: the chosen region (labelled), else one at
// full colour; a freeform drawing: an element with a chosen value's name, else its middle mark; a canvas chart
// (Chart.js): its first dataset's middle point.
const MARKS = `(() => {
  const out = [];
  const hp = new URLSearchParams(location.hash.slice(1));
  const chosen = [...hp.entries()].filter(([k, v]) => k !== 'tab' && k !== 'only' && v && v !== 'All').flatMap(([, v]) => v.split('|'));
  const low = (s) => String(s ?? '').trim().toLowerCase();
  const isChosen = (s) => chosen.some((c) => low(c) === low(s));
  for (const el of document.querySelectorAll('section.section .chart[data-visual], section.section .chart[data-echart]')) {
    if (!el.offsetParent || !el.clientWidth) continue;
    const sid = el.closest('section.section').id;
    let p = null;
    let kind = el._chart ? 'echarts' : 'draw:' + (el.dataset.draw || el.dataset.visualFile);
    if (el._chart) {
      const c = el._chart, opt = c.getOption();
      const cats = [].concat(opt.xAxis || [], opt.yAxis || []).find((a) => a && a.type === 'category' && Array.isArray(a.data));
      const pickIndex = cats ? cats.data.findIndex((d) => isChosen(d && typeof d === 'object' ? d.value : d)) : -1;
      for (let si = 0; si < (opt.series || []).length && !p; si++) {
        const s = opt.series[si];
        if (s.silent || String(s.name || '').startsWith('_') || (s.itemStyle && s.itemStyle.opacity === 0)) continue;
        const d = c.getModel().getSeriesByIndex(si)?.getData();
        if (!d) continue;
        if (s.type === 'map') {
          kind = 'echarts map';
          const items = (s.data || []).filter((x) => x && x.name && typeof (x.raw ?? x.value) === 'number');
          const full = items.filter((x) => !(x.itemStyle && x.itemStyle.opacity < 1));
          const pick = items.find((x) => x.label && x.label.show) || items.find((x) => isChosen(x.name)) || full[Math.floor(full.length / 2)] || items[0];
          const xy = pick && c.convertToPixel({ seriesIndex: si }, pick.name);
          if (xy && isFinite(xy[0]) && isFinite(xy[1])) p = { x: xy[0], y: xy[1], what: pick.name };
          break;
        }
        const found = [];
        const pts = d.getLayout && d.getLayout('points');
        if (pts && pts.length >= 2) for (let i = 0; i + 1 < pts.length; i += 2) if (isFinite(pts[i]) && isFinite(pts[i + 1])) found.push({ i: i / 2, x: pts[i], y: pts[i + 1] });
        if (!found.length) for (let i = 0; i < d.count(); i++) {
          const l = d.getItemLayout(i);
          if (!l) continue;
          if (Array.isArray(l) && isFinite(l[0]) && isFinite(l[1])) found.push({ i, x: l[0], y: l[1] });
          else if (l && isFinite(l.x) && isFinite(l.width)) found.push({ i, x: l.x + l.width / 2, y: l.y + l.height / 2 });
          else if (l && isFinite(l.cx) && isFinite(l.r)) { const a = ((l.startAngle || 0) + (l.endAngle || 0)) / 2; const rr = ((l.r0 || 0) + l.r) / 2; found.push({ i, x: l.cx + Math.cos(a) * rr, y: l.cy + Math.sin(a) * rr }); }
        }
        if (found.length) {
          const hit = (pickIndex >= 0 && found.find((f) => f.i === pickIndex)) || found[Math.floor(found.length / 2)];
          p = { x: hit.x, y: hit.y, what: (s.name || s.type) + ' #' + (hit.i + 1) + (pickIndex >= 0 && hit.i === pickIndex ? ' (chosen)' : '') };
        }
      }
    } else {
      const b = el.getBoundingClientRect();
      const canvas = el.querySelector('canvas');
      const cj = canvas && window.Chart && window.Chart.getChart && window.Chart.getChart(canvas);
      if (cj) {
        kind += ' (canvas)';
        const pts = cj.getDatasetMeta(0).data || [];
        const q = pts[Math.floor(pts.length / 2)];
        if (q) { const r = canvas.getBoundingClientRect(); p = { x: r.left - b.left + q.x, y: r.top - b.top + q.y, what: 'point #' + (Math.floor(pts.length / 2) + 1) }; }
      } else {
        const marks = [...el.querySelectorAll('[data-name], g.tile, svg circle, svg rect, svg path')]
          .filter((m) => { const r = m.getBoundingClientRect(); return r.width >= 3 && r.height >= 3 && r.width < b.width * 0.9 && getComputedStyle(m).pointerEvents !== 'none'; });
        const named = marks.filter((m) => m.hasAttribute('data-name') || m.querySelector(':scope > title'));
        const pool = named.length ? named : marks;
        const m = pool.find((x) => isChosen(x.getAttribute('data-name'))) || pool.find((x) => x.getAttribute('data-in') === '1' && Number(x.getAttribute('opacity') ?? 1) >= 1) || pool[Math.floor(pool.length / 2)];
        if (m) { const r = m.getBoundingClientRect(); p = { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, what: m.getAttribute('data-name') || m.getAttribute('aria-label') || m.tagName }; }
      }
    }
    out.push({ section: sid, kind, at: p });
  }
  return out;
})()`;

// In the page, after the mouse moved: the readout the chart at index k shows. ECharts: its tooltip (class chart-tip);
// a freeform drawing: a tooltip box it shows inside its box, else the <title> of the element under the mouse (SVG and
// D3 items), else a canvas chart's own tooltip (Chart.js).
const READOUT = (k, section, x, y) => `(() => {
  const s = document.getElementById(${JSON.stringify(section)});
  const shown = (t) => { const cs = getComputedStyle(t); return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && t.innerText.trim(); };
  const text = (t) => t.innerText.replace(/\\s*\\n\\s*/g, ' / ').trim();
  const tips = [...s.querySelectorAll('.chart-tip')].filter(shown);
  if (tips.length) return tips.map(text).join(' || ');
  const box = [...document.querySelectorAll('section.section .chart[data-visual], section.section .chart[data-echart]')].filter((e) => e.offsetParent && e.clientWidth)[${k}];
  if (!box) return null;
  if (box._chart) {   // an ECharts tooltip without the class (a chart drawn before it was set)
    const t = [...box.querySelectorAll('div')].filter((d) => getComputedStyle(d).position === 'absolute' && /z-index/.test(d.getAttribute('style') || '') && shown(d));
    return t.length ? t.map(text).join(' || ') : null;
  }
  const floating = [...box.querySelectorAll('div')].filter((d) => d !== box && !d.classList.contains('draw-holder') && !d.classList.contains('visual-out') && getComputedStyle(d).position === 'absolute' && getComputedStyle(d).pointerEvents === 'none' && shown(d));
  if (floating.length) return floating.map(text).join(' || ');
  for (let el = document.elementFromPoint(${x}, ${y}); el && el !== box; el = el.parentElement) {
    const t = el.querySelector && el.querySelector(':scope > title');
    if (t && t.textContent.trim()) return t.textContent.trim() + ' (svg title)';
  }
  const canvas = box.querySelector('canvas'), cj = canvas && window.Chart && window.Chart.getChart && window.Chart.getChart(canvas);
  if (cj && cj.tooltip && cj.tooltip.opacity > 0) return [...(cj.tooltip.title || []), ...(cj.tooltip.body || []).flatMap((b) => b.lines)].join(' / ') + ' (canvas)';
  return null;
})()`;

// In the page: every visual drawn (section, its file, rows given, times drawn, what it shows: the category labels of a
// chart, the row count of a table), for a { "visuals": true } step; and every visual's checks (the runtime's data-checks)
const VISUALS = `[...document.querySelectorAll('section.section [data-visual]')].map((b) => {
  const c = b._chart, o = c && c.getOption();
  const cat = o && [].concat(o.xAxis || [], o.yAxis || []).find((a) => a && a.type === 'category' && Array.isArray(a.data));
  return { section: b.closest('section.section').id, file: b.dataset.visualFile, rows: Number(b.dataset.rows), drawn: Number(b.dataset.drawn),
    shown: !!b.offsetParent, labels: cat ? cat.data.map((d) => (d && typeof d === 'object' ? d.value : d)) : undefined,
    series: o ? (o.series || []).map((s) => (s.data || []).length) : undefined, tableRows: b.querySelectorAll('tbody tr').length || undefined };
})`;
const CHECKS = `[...document.querySelectorAll('section.section [data-visual][data-checks]')].flatMap((b) => b.dataset.checks.split('\\n').map((c) => [b.closest('section.section').id, b.dataset.visualFile, c]))`;

/** What is wrong with a readout, or null. */
function flagOf(t) {
  if (t === null || t === undefined || !String(t).trim()) return 'EMPTY';
  const s = String(t);
  if (/\bundefined\b|\bNaN\b|\[object /.test(s)) return 'UNFILLED (undefined, NaN or an object)';
  // a list printed raw: [1, 2], or numbers joined by commas that are no thousands ("4.5,3", "12,3", "3,-1")
  if (/\[\s*-?[\d.]+\s*(,\s*-?[\d.]+\s*)+\]|\d\.\d+,-?\d|\d,-\d|\b\d+,\d{1,2}\b(?![\d.])|\b\d+,\d{4,}\b/.test(s)) return 'RAW LIST of numbers';
  if (/\{[a-z@][^{}]*\}|\$\{/i.test(s)) return 'TEMPLATE TEXT';
  return null;
}

async function hoverCharts(b) {
  const list = await b.evaluate(MARKS);
  const readouts = [];
  for (let k = 0; k < list.length; k++) {
    const item = list[k];
    if (!item.at) { readouts.push({ section: item.section, kind: item.kind, readout: null, flag: 'NO MARK found to hover' }); continue; }
    // scroll the chart into view, then work out where its mark is now
    const pt = await b.evaluate(`(() => { const box = [...document.querySelectorAll('section.section .chart[data-visual], section.section .chart[data-echart]')].filter((e) => e.offsetParent && e.clientWidth)[${k}]; box.scrollIntoView({ block: 'center' }); const r = box.getBoundingClientRect(); return { x: r.left + ${item.at.x}, y: r.top + ${item.at.y} }; })()`);
    await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
    await sleep(120);
    for (const dx of [-1, 0]) await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x + dx, y: pt.y });
    await sleep(400);
    const text = await b.evaluate(READOUT(k, item.section, pt.x, pt.y));
    readouts.push({ section: item.section, kind: item.kind, mark: item.at.what, readout: text, flag: flagOf(text) });
  }
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  return readouts;
}

async function main() {
  const width = plan.width ?? 1280;
  const height = plan.height ?? 900;
  let started = null;
  let url = given;
  if (!url) {
    const dev = await devPage();
    started = dev.started;
    if (!dev.page) throw new Error('npm run dev did not start; run it yourself to see why');
    url = dev.page;
  }
  if (plan.hash) url = `${url.replace(/#.*$/, '')}#${plan.hash}`;
  const out = { url, steps: [] };
  const exes = browsers();
  if (!exes.length) throw new Error('no Chrome or Edge found');
  const b = await connect(exes[0], width, height);
  try {
    const { send, evaluate, settle } = b;
    await send('Page.navigate', { url });
    await settle();
    const steps = hoverAll ? hoverAllSteps(await evaluate(META)) : plan.steps ?? [];
    for (const step of steps) {
      const done = { ...step };
      if (step.click) {
        const box = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(step.click)}); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
        if (!box) throw Object.assign(new Error(`no element ${step.click}`), { at: done });
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
        await sleep(120);
      } else if (step.key) {
        const keys = { Enter: [13, '\r'], Escape: [27], Tab: [9], ArrowDown: [40], ArrowUp: [38], ArrowLeft: [37], ArrowRight: [39], Home: [36], End: [35], PageUp: [33], PageDown: [34], ' ': [32, ' '], Backspace: [8] };
        const [code, text] = keys[step.key] ?? [step.key.toUpperCase().charCodeAt(0), step.key];
        const base = { key: step.key, code: step.key === ' ' ? 'Space' : step.key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
        await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}) });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
        await sleep(120);
      } else if (step.type !== undefined) {
        await send('Input.insertText', { text: String(step.type) });
        await sleep(120);
      } else if (step.hash !== undefined) {
        await evaluate(`location.hash = ${JSON.stringify(step.hash)}`);
        await sleep(300);
        await settle();
        await sleep(600);   // charts draw after the data arrives
      } else if (step.visuals) {
        done.value = await evaluate(VISUALS);
      } else if (step.hover === 'charts') {
        done.value = await hoverCharts(b);
      } else if (step.settle) {
        await sleep(150);
        await settle();
      } else if (step.wait) {
        await sleep(step.wait);
      } else if (step.read) {
        done.value = await evaluate(step.read);
      } else if (step.shot) {
        const w = step.width ?? width;
        await send('Emulation.setDeviceMetricsOverride', { width: w, height, deviceScaleFactor: 1, mobile: false });
        await sleep(400);
        await settle();
        const h = step.full ? Math.min(12000, await evaluate('Math.ceil(document.documentElement.scrollHeight)')) : height;
        if (step.full) await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
        await sleep(400);
        const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: Boolean(step.full) });
        const target = path.resolve(step.shot);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, Buffer.from(data, 'base64'));
        done.file = target;
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        await sleep(200);
      }
      out.steps.push(done);
    }
    out.checks = await evaluate(CHECKS);
    out.ok = true;
  } catch (e) {
    out.ok = false;
    out.error = e.message;
  } finally {
    out.errors = [...new Set(b.errors)];
    await b.close();
    stopDev(started);
  }
  return out;
}

main().then(
  (out) => {
    // for people: hover readouts as plain lines, one per chart (flagged ones marked), then the page errors; for
    // programs: the last line, one JSON object (its "errors" lists the page errors, "clean" says whether there were none)
    let flagged = 0;
    for (const s of out.steps) {
      if (s.hover !== 'charts') continue;
      console.log(`hover ${s.as ?? ''}:${s.value?.length ? '' : ' no charts on this tab'}`);
      for (const r of s.value ?? []) {
        if (r.flag) flagged += 1;
        console.log(`  ${r.flag ? `${r.flag}: ` : ''}${r.section} (${r.kind}${r.mark ? `, ${r.mark}` : ''}): ${r.readout ?? '(no readout)'}`);
      }
    }
    const hovers = out.steps.filter((s) => s.hover === 'charts');
    if (hovers.length) console.log(`hover: ${hovers.reduce((n, s) => n + (s.value?.length ?? 0), 0)} readouts, ${flagged ? `${flagged} flagged` : 'none flagged'}`);
    for (const s of out.steps.filter((x) => x.visuals)) {
      console.log(`visuals ${s.as ?? ''}:`);
      for (const v of s.value ?? []) console.log(`  ${v.section} (${v.file}): ${v.rows} rows, drawn ${v.drawn}x${v.labels ? `, labels ${v.labels.join(' | ')}` : ''}${v.series ? `, series points ${v.series.join(', ')}` : ''}${v.tableRows ? `, ${v.tableRows} table rows` : ''}${v.shown ? '' : ' (hidden tab)'}`);
    }
    for (const [sid, f, c] of out.checks ?? []) console.log(/^warning: /.test(c) ? `warning: ${sid} (Src/Sections/${f}): ${c.slice(9)}` : `check: ${sid} (Src/Sections/${f}): ${c}`);   // a warning (too many series or points): information
    const pe = pageErrors(out.errors);
    for (const line of pe.lines) console.log(line);
    console.log(JSON.stringify({ ...out, clean: pe.clean, steps: out.steps.map((s) => (s.hover === 'charts' ? { hover: s.hover, as: s.as, charts: s.value?.length ?? 0, readouts: s.value } : s)) }));
    process.exit(!out.ok ? 1 : pe.clean ? 0 : 2);
  },
  (e) => {
    console.log(JSON.stringify({ ok: false, error: e.message }));
    process.exit(1);
  },
);
