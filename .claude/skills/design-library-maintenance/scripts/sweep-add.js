#!/usr/bin/env node

/**
 * Proves every library item can be added: makes a scratch report, deck and dashboard in a temp folder with made-up
 * data, adds every addable item by id through each skill's own add command (as a user would), builds, and prints one
 * line per case and a summary. Exit code 1 on any FAIL. No dependencies.
 *
 *   node sweep-add.js [--target report|deck|dashboard|all] [--all] [--only CT-34,TB-09] [--library <folder>] [--skills <.claude/skills>] [--shots]
 *
 * Default: a SMALL sample, about three items per tool (SMALL below), one case each (all required columns given), a fresh small
 * scratch output per tool, 60 seconds per case, the hover and narrow-screen page check once per tool. --all: every item, every
 * variant, 600 seconds per case (slow: hundreds of slides in one deck); --only picks ids from either.
 *
 * The library: --library, else design-library beside the .claude folder this skill sits in. The skills: --skills, else
 * the skills folder this skill sits in (.claude/skills).
 *
 * Cases for every chart, table and hero card: all slots given; optional slots left out; one required slot left out.
 * Decks also: every slide alone, a chart swapped into each slide with a chart spot, a chart given to each slide
 * without one, each animation as its own slide. Reports: every addable animation too.
 * Result: PASS (added, no MANUAL: line), MANUAL (added, with a MANUAL: line to edit by hand), FAIL (refused or broke).
 * Page checks (pageChecks), once per built report, deck and dashboard: every chart hovered in a hidden browser (the case that
 * added it FAILs on an empty tooltip or one reading undefined, NaN, [object, a raw array or {c}; the readout goes on its line),
 * and at 390px wide the page must not scroll sideways.
 * Every add writes a visual script (design-library/support/chart-scripts.md). A visual drawing with another library (D3 ...)
 * is checked once more where it landed: the report's built section and the deck's built slide hold its box (script and rows),
 * the page loads its library files once, the dashboard section passes its script to Item and its rows carry every column the
 * script's header names.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('./save-item.js');   // finds the library (--library, or design-library beside .claude)
const I = S.I;                          // <library>/support/item.js

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i === -1 ? undefined : args[i + 1]; };
const target = opt('--target') || 'all', shots = args.includes('--shots'), ALL = args.includes('--all');
const SMALL = { report: ['CT-34', 'LY-10', 'CL-05', 'MH-01', 'HC-01'], deck: ['CT-34', 'LV-02', 'LY-10', 'HC-01'], dashboard: ['CT-34', 'LY-10', 'NV-02', 'MH-01', 'HC-01'] };   // one chart, one text box, one of control / slide / shell, one hero card, one masthead with figure and chart boxes (not for decks)
let only = opt('--only') ? opt('--only').split(',') : null;
const LIMIT = ALL ? 600000 : 60000;   // milliseconds a case may take
const skills = opt('--skills') || [path.join(__dirname, '..', '..'), path.join(S.LIB, '..', '.claude', 'skills')].find(d => fs.existsSync(path.join(d, 'reports')));
if (!skills) { console.error('STOP: no skills folder found (this skill\'s .claude/skills, or .claude/skills beside the library); pass --skills <folder>'); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-add-'));
const PY = ['python', 'python3', 'py'].find(p => !spawnSync(p, ['--version']).error) || 'python';

/* ---------- made-up data: 3 text columns, a date, 4 numbers, 72 rows ---------- */
const rows = [];
['North', 'South', 'East', 'West'].forEach((region, r) => ['Gold', 'Silver', 'Bronze'].forEach((product, p) => [1, 2, 3, 4, 5, 6].forEach(m => {
  const paid = 100 + r * 20 + p * 10 + m * 5;
  rows.push({ region, product, segment: m % 2 ? 'New' : 'Renewal', date: `2025-0${m}-15`, paid, allowed: paid + 15, members: 50 + r * 5 + m, plan: 110 + r * 15 });
})));
const csv = path.join(tmp, 'data.csv');
fs.writeFileSync(csv, ['region,product,segment,date,paid,allowed,members,plan'].concat(rows.map(o => Object.values(o).join(','))).join('\n') + '\n');

/* ---------- slots from a data note, by kind: text, number, figure ---------- */
function slotArgs(note, mode) {
  const text = ['region', 'product', 'segment'], nums = ['paid', 'allowed', 'members', 'plan'];
  let t = 0, n = 0;
  const req = note.filter(s => s.count === 'one' || s.count === 'one or more');
  const dropped = mode === 'required-out' ? (req[0] || {}).name : null;
  const out = [];
  note.forEach(s => {
    if (s.name === dropped) return;
    if (mode !== 'all' && (s.count === 'optional' || s.count === 'any') && mode === 'optional-out') return;
    let v;
    if (s.kind === 'figure') v = 'plan';   // a figure is a column of the rows, its first value used (chart-scripts.md, section 2)
    else if (s.kind === 'text') v = /(^|-)(period|age)($|-)/.test(s.name) ? 'date' : text[t++ % text.length];   // time slots carry role names (build-index.js forbids month, year ...)
    else v = s.count === 'one or more' || s.count === 'any' ? [nums[n++ % 4], nums[n++ % 4]].join(',') : nums[n++ % 4];
    out.push('--slot', `${s.name}=${v}`);
  });
  return out;
}
/* every item: the one-file ones (charts, tables, hero cards, animations) and the folders (themes, shells, mastheads, controls, slides, layouts, text boxes) */
const ALLITEMS = I.visualItems().concat(I.pieces().map(p => ({ h: p.h, piece: p })));
const pieceOf = id => (ALLITEMS.find(i => i.h.id === id) || {}).piece;
const hasItem = id => ALLITEMS.some(i => i.h.id === id);
let items = [];
const scope = tgt => { const ids = opt('--only') ? only : ALL ? null : SMALL[tgt]; items = ALLITEMS.filter(i => !ids || ids.includes(i.h.id)); };   // the items a target's cases use
const ofType = (...ts) => items.filter(i => ts.includes(i.h.type)).map(i => i.h.id);
const noteOf = id => I.copyOf(I.get(id)).data || [];
const addable = id => !/^none/.test(I.get(id).h.fits || '');
const variants = id => { const n = noteOf(id); if (!ALL) return ['all']; return ['all'].concat(n.some(s => s.count === 'optional' || s.count === 'any') ? ['optional-out'] : [], n.some(s => s.count === 'one' || s.count === 'one or more') ? ['required-out'] : []); };

/* ---------- running a case ---------- */
const results = [];
/* the console line is cut at 240 characters; results.txt always holds each line in full */
const say = res => console.log(`${res.status.padEnd(6)} ${res.tgt.padEnd(9)} ${res.label}${res.why ? '  ' + (res.why.length > 240 ? res.why.slice(0, 237) + '...' : res.why) : ''}`);
/* refuse: the case should be refused (a retired id): a refusal passes, an add fails. Returns { ok, lines }. */
function run(tgt, label, exe, argv, cwd, refuse) {
  if (tgt === 'report' && argv[0] === 'run.py') argv = [...argv, '--library', S.LIB];   // a report keeps no library path: each command is told
  // a dashboard keeps no library path either: each copying command is told (check, dev, build, export read none)
  if (tgt === 'dashboard' && /^(new-section|swap|theme|fonts|cardframe|nav|motion|frame|new-filter|show|library)\.mjs$/.test(path.basename(String(argv[0])))) argv = [...argv, '--library', S.LIB];
  const r = spawnSync(exe, argv, { cwd, encoding: 'utf8', timeout: LIMIT, shell: false });
  const lines = `${r.stdout || ''}\n${r.stderr || ''}`.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const manual = lines.find(l => /^MANUAL:/.test(l));
  const bad = !!(r.error || r.status !== 0);
  const err = r.error ? String(r.error.message) : lines.find(l => /^(STOP|ERROR)\b/.test(l)) || (lines.some(l => /^Traceback/.test(l)) && lines[lines.length - 1]) ||
    lines.find(l => /Error|refus|cannot/.test(l)) || lines[lines.length - 1] || `exit ${r.status}`;
  const res = refuse ? { tgt, label, status: bad ? 'PASS' : 'FAIL', why: bad ? `refused as expected: ${err}` : 'added, but it should be refused' }
    : { tgt, label, status: bad ? 'FAIL' : manual ? 'MANUAL' : 'PASS', why: bad ? err : manual || '' };
  // a deck case's slide files (a slide with no spot for the item adds two): the page checks find its slides by them
  const added = lines.map(l => l.match(/^Added (slides\/\S+?\.html)/)).filter(Boolean).map(m => m[1]);
  if (added.length) Object.defineProperty(res, 'files', { value: added });
  results.push(res);
  say(res);
  return { ok: !bad, lines, res };
}
const caseName = (id, v) => `${id.toLowerCase().replace('-', '')}_${v.replace('-', '_')}`;

/* ---------- visuals drawing with another library (D3 ...): what was added must draw ----------
   An add that passes is checked once more where it landed: its box holds the script and rows that parse, the page loads the
   library files its // loads: line names, and the dashboard section passes its script to Item. A miss turns the case into a
   FAIL with the reason. */
const isFree = id => { const c = I.copyOf(I.get(id)); return (c.scripts || []).length > 0 || /SVG|D3|Plotly|Chart\.js|Vega/.test(c.library || ''); };
const scriptsOf = id => I.copyOf(I.get(id)).scripts || [];
function drawProblems(text) {   // every visual box in a piece of HTML: its script, and rows that parse with at least one row
  const out = [], found = [...text.matchAll(/<div\b[^>]*\bdata-visual\b[^>]*>\s*<script type="text\/x-visual">([\s\S]*?)<\/script>\s*<script type="application\/json" data-rows>([\s\S]*?)<\/script>/g)];
  if (!found.length) return ['no visual box (script and rows) where the item went'];
  found.forEach(m => {
    let d; try { d = JSON.parse(m[2]); } catch (e) { out.push(`its rows do not parse: ${e.message}`); return; }
    if (!Object.values(d || {}).some(r => Array.isArray(r) && r.length)) out.push('its box has no rows');
  });
  return out;
}
function failCase(res, why) { if (!res || res.status === 'FAIL') return; res.status = 'FAIL'; res.why = `visual: ${why}`; say(res); }

/* ---------- report: analysis add-section --use ---------- */
/* section ids in page order, from the report's page-map.json (a "text: ..." entry is not a section) */
const mapOrder = rep => { try { return JSON.parse(fs.readFileSync(path.join(rep, 'page-map.json'), 'utf8')).sections.filter(x => /^s\d+_/.test(x)); } catch (e) { return null; } };
function report() {
  scope('report');
  const rep = path.join(tmp, 'report');
  if (!run('report', 'new report', PY, [path.join(skills, 'reports', 'scripts', 'new_report.py'), tmp, 'report', '--title', 'Sweep', '--question', 'Can every item be added?', '--source', `data=${csv}`, '--library', S.LIB], tmp).ok) return;
  const free = {};   // case name -> its result, for the freeform check after the build
  ofType('chart', 'table', 'hero card').forEach(id => variants(id).forEach(v => { const r = run('report', `${id} ${v}`, PY, ['run.py', 'add-section', caseName(id, v), '--use', id, '--source', 'data', ...slotArgs(noteOf(id), v)], rep); if (isFree(id)) free[caseName(id, v)] = { id, res: r.res }; }));
  ofType('animation').forEach(id => run('report', `${id} ${addable(id) ? 'animation' : 'refused (expected)'}`, PY, ['run.py', 'add-section', caseName(id, 'anim'), '--use', id, '--source', 'data', ...slotArgs(noteOf(id), 'all')], rep, !addable(id)));
  const rp = path.join(rep, 'report.py');
  const built = run('report', 'build (run.py report)', PY, ['run.py', 'report'], rep);
  if (built.ok && Object.keys(free).length) {   // each freeform section of the built page: its rows, and its library loaded once
    const page = fs.readFileSync(path.join(rep, 'report.html'), 'utf8');
    const order = mapOrder(rep) || [];
    const parts = page.split(/<section class="sec" id="s\d+"[^>]*>/).slice(1);
    Object.entries(free).forEach(([name, c]) => {
      if (c.res.status === 'FAIL') return;
      const at = order.findIndex(s => s.replace(/^s\d+_/, '') === name);
      if (at === -1 || !parts[at]) return failCase(c.res, 'its section is not in the built report');
      const p = drawProblems(parts[at]);
      if (p.length) return failCase(c.res, p.join('; '));
      const lack = scriptsOf(c.id).filter(u => (page.match(new RegExp(`<script src="${u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g')) || []).length !== 1);
      if (lack.length) failCase(c.res, `the built page does not load ${lack.join(', ')} exactly once`);
    });
  }
  // text boxes (chart-scripts.md 14.1: a layout item whose block is one box, or LY-15's note beside a chart): each added by
  // run.py add-text, then one build. The first summary goes under the masthead (it must replace the answer box), a note
  // holding a chart goes in section 1 (round its visual), the rest in or after section 2. Each must land as texts/<name>.visual.js,
  // its figures from the metrics, with no figure-n span or WORD: marker, and its sample sentences flagged.
  const textIds = items.filter(i => i.h.type === 'layout' && /^LY-1[0-5]$/.test(i.h.id)).map(i => i.h.id);
  if (built.ok && textIds.length) {
    let top = null;
    const tcases = textIds.map((id, k) => {
      const chart = pieceOf(id).visuals.some(v => /^chart(-\d+)?$/.test(v.spot)), summary = !top && /^summary-/.test(pieceOf(id).h.name);
      if (summary) top = id;
      const where = chart ? ['--in', '1'] : summary ? ['--under-masthead'] : k % 2 ? ['--in', '2'] : ['--after', '2'];
      const n = `t_${id.toLowerCase().replace('-', '')}`;
      return { id, n, res: run('report', `${id} text (${where.join(' ')})`, PY, ['run.py', 'add-text', n, '--use', id, ...where], rep).res };
    });
    const tb = run('report', 'build with text items', PY, ['run.py', 'report'], rep);
    const page = tb.ok ? fs.readFileSync(path.join(rep, 'report.html'), 'utf8') : '';
    tcases.forEach(c => {
      if (!tb.ok) return frameCase(c.res, ['the report did not build with it']);
      const p = [];
      if (!fs.existsSync(path.join(rep, 'texts', `${c.n}.visual.js`))) p.push('no texts/<name>.visual.js was written');
      if (fs.existsSync(path.join(rep, 'texts', `${c.n}.html`))) p.push('an old-form texts/<name>.html was written');
      if (!page.includes(`data-item="${c.id}"`)) p.push('it is not on the built page');
      if (/class="[^"]*\bfigure-\d|\bWORD:/.test(page)) p.push('a figure-n span or WORD: marker reached the page');
      if (c.id === top && (!page.includes('class="answer-summary"') || page.includes('<section class="answer"'))) p.push('it did not take the answer box\'s place');
      frameCase(c.res, p);
    });
    if (tb.ok && !tb.lines.some(l => /sample wording/.test(l))) frameCase(tb.res, ['the sample sentences of the text boxes were not flagged']);
  }
  if (shots) run('report', 'shot', PY, ['run.py', 'shot'], rep);
  reportFrame();
  pageChecks('report', path.join(rep, 'report.html'));   // PAGE CHECKS: hover on every chart, no sideways scroll at 390px (pageChecks)
}

/* ---------- report: every masthead, shell and control on a small scratch report, checked where it landed ----------
   Mastheads (chart-scripts.md 14.3): the band's typed text in page.html, the period a box, and an emptied spot leaves no gap
   (measured in a browser). Shells: the menu or tabs built from the sections, every chart drawn (each tab's when shown).
   Controls (14.5): each added with --shows and --rows (under the masthead or in a section), then driven in a browser; its own
   data-shows must hide and show its targets as its value says. The browser checks need Chrome or Edge; without one those cases are MANUAL. */
const BROWSER = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  path.join(os.homedir(), 'AppData/Local/Google/Chrome/Application/chrome.exe'), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
let browsed = 0;
/* size: the window ('1280,900'); budget: virtual milliseconds the page may run. The script may return a promise (awaited). */
function browse(page, js, size = '1280,900', budget = 10000) {   // the built page with a test script added, run headless; the script's return value, or { error }
  if (!BROWSER) return null;
  const f = page.replace(/\.html$/, `-test${++browsed}.html`), src = fs.readFileSync(page, 'utf8'), at = src.lastIndexOf('</body>');
  const test = `<script>window.addEventListener('load', function () { setTimeout(function () { var out;
    try { out = (function () { ${js} })(); } catch (e) { out = { error: String(e && e.message || e) }; }
    Promise.resolve(out).catch(function (e) { return { error: String(e && e.message || e) }; }).then(function (out) {
    out = out || {}; out.pageErrors = document.documentElement.getAttribute('data-errors') || ''; out.echarts = !!window.echarts;
    document.documentElement.setAttribute('data-test', JSON.stringify(out)); }); }, 400); });</script>`;
  fs.writeFileSync(f, src.slice(0, at) + test + src.slice(at));
  const prof = fs.mkdtempSync(path.join(tmp, 'browser-'));
  const r = spawnSync(BROWSER, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${prof}`, `--virtual-time-budget=${budget}`,
    `--window-size=${size}`, '--dump-dom', require('url').pathToFileURL(f).href], { encoding: 'utf8', timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
  const m = (r.stdout || '').match(/<html[^>]*?\sdata-test="([^"]*)"/);
  if (!m) return { error: 'the test page gave no result' };
  try { return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')); }
  catch (e) { return { error: `the test result does not parse: ${e.message}` }; }
}
function frameCase(res, problems, browserNeeded) {   // a case that added fine, judged by what was found where it landed
  if (!res || res.status === 'FAIL') return;
  if (problems.length) { res.status = 'FAIL'; res.why = problems.join('; '); say(res); }
  else if (browserNeeded && !BROWSER) { res.status = 'MANUAL'; res.why = 'MANUAL: no Chrome or Edge to check it in a browser'; say(res); }
}

/* ---------- page checks: hover and narrow width, once per built page (one marked call at the end of each target) ----------
   Hover: the mouse goes to a mark well inside every chart on the page (ECharts: a data point's pixel position from the chart's
   instance; Chart.js: a point of its first dataset; SVG and other drawings: the first drawn mark with a title, else the marks
   nearest the middle until a tooltip shows) and the tooltip's text is read. The case that added the chart FAILs when the text is
   empty, or reads "undefined", "NaN", "[object", a raw array or unfilled template text ({c}, {s|...}); the readout is added to
   the case's line either way. Narrow: at 390px wide the page must not scroll sideways (document wider than the window); what
   sticks out fails its case, and each page gets one line. Report and deck: the built page opened twice headless (1280px, 390px);
   dashboard: two probes (Tools/probe.mjs) of one running dashboard. A deck is walked slide by slide. */
const PAGE_LIB = String.raw`
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function clean(t) { return String(t || '').replace(/\s*\n\s*/g, ' / ').replace(/\s+/g, ' ').trim(); }
function where(el) {   /* the section (report), slide file (deck) or section id (dashboard) an element is in, and its item */
  var w = {}, sec = el.closest('section.sec'), dsec = el.closest('section.section'), slide = el.closest('.slides > section');
  if (sec) w.sec = Array.prototype.indexOf.call(document.querySelectorAll('section.sec'), sec);
  if (dsec) w.dash = dsec.id;
  if (slide) for (var n = slide.previousSibling; n; n = n.previousSibling) { if (n.nodeType === 8) { w.file = n.nodeValue.trim(); break; } if (n.nodeType === 1) break; }
  var it = el.closest('[data-item]'); w.item = it ? it.getAttribute('data-item') : '';
  return w;
}`;
const HOVER_JS = PAGE_LIB + String.raw`
var BAD = [[/undefined/, 'reads "undefined"'], [/NaN/, 'reads "NaN"'], [/\[object/, 'reads "[object"'], [/\[\s*-?\d/, 'shows a raw array'],
  [/\d,(?=\d{1,2}(?!\d)|\d{4,}|[A-Za-z])/, 'shows a raw array'], [/\{[a-z@][^{}]*\}|\{\w+\|/i, 'shows unfilled template text']];
function fault(t) { if (!t) return 'the tooltip is empty'; for (var i = 0; i < BAD.length; i++) if (BAD[i][0].test(t)) return 'the tooltip ' + BAD[i][1]; return ''; }
function fire(target, cx, cy) {
  var o = { bubbles: true, cancelable: true, composed: true, clientX: cx, clientY: cy, view: window, pointerId: 1, pointerType: 'mouse', isPrimary: true };
  ['pointerover', 'pointermove'].forEach(function (t) { try { target.dispatchEvent(new PointerEvent(t, o)); } catch (e) { /* no pointer events */ } });
  ['mouseover', 'mousemove'].forEach(function (t) { target.dispatchEvent(new MouseEvent(t, o)); });
}
function point(el, x, y, box) {   /* x, y in el's own pixels: the mark under that point gets the mouse */
  var r = el.getBoundingClientRect(), k = el.offsetWidth ? r.width / el.offsetWidth : 1, cx = r.left + x * k, cy = r.top + y * k, at = document.elementFromPoint(cx, cy);
  fire(at && box.contains(at) ? at : el, cx, cy);
}
function tipOf(c) {
  var dom = c.getDom && c.getDom();
  if (!dom) return '';
  var ds = dom.querySelectorAll('div'), t = '';
  for (var i = 0; i < ds.length; i++) { var s = ds[i].style; if (s.zIndex === '9999999' && s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0') t = ds[i].innerText; }
  return clean(t);
}
function spots(c) {   /* up to four points well inside the plot: the middle data point of each shown series first */
  var out = [];
  c.getModel().getSeries().forEach(function (s) {
    var o = s.option || {};
    if (/^_/.test(s.name || '') || o.silent || (o.itemStyle && o.itemStyle.opacity === 0) || (o.tooltip && o.tooltip.show === false)) return;
    var d = s.getData(), n = d.count();
    [Math.floor(n / 2), Math.floor(n / 3), 0].forEach(function (i) {
      if (i >= n) return;
      var p = null, l = d.getItemLayout(i), el = d.getItemGraphicEl(i);
      if (l && l.cx != null && l.r != null) { var a = (l.startAngle + l.endAngle) / 2, rr = ((l.r0 || 0) + l.r) / 2; p = [l.cx + rr * Math.cos(a), l.cy + rr * Math.sin(a)]; }
      else if (el && el.getBoundingRect) { var b = el.getBoundingRect().clone(), m = el.getComputedTransform && el.getComputedTransform(); if (m) b.applyTransform(m); if (b.width > 0 || b.height > 0) p = [b.x + b.width / 2, b.y + b.height / 2]; }
      if (!p && Array.isArray(l)) p = l;
      else if (!p && l && l.x != null) p = [l.x + (l.width || 0) / 2, l.y + (l.height || 0) / 2];
      if (p && isFinite(p[0]) && isFinite(p[1])) out.push(p);
    });
  });
  return out.slice(0, 4);
}
/* An animation plays as it scrolls into view (a report) or as its slide shows (a deck): it redraws the page's charts and keeps
   the mouse off its own while they draw in. Wait for an animation's own start, then until no chart is drawing in. */
var gone = function (c) { return !c || (c.isDisposed && c.isDisposed()); };
async function settle(box) {
  var an = box && box.closest('[data-item^="AN-"]');
  for (var k = 0; an && k < 30 && !an.classList.contains('play'); k++) await wait(100);
  for (var j = 0; j < 40; j++) {
    await wait(100);
    if (!Array.prototype.some.call(document.querySelectorAll('.chart[data-echart], .chart[data-visual]'), function (b) { return b._holder && b._holder.style.pointerEvents === 'none'; })) return;
  }
}
async function hoverEchart(box) {
  if (box.closest('[data-item^="AN-"]')) await settle(box);
  for (var round = 0; round < 3; round++) {
    var c = box._chart;
    if (gone(c)) { await settle(box); c = box._chart; }
    if (gone(c)) return { skip: 'not drawn' };
    var tt = (c.getOption().tooltip || [])[0];
    if (!tt || tt.show === false) return { skip: 'hover turned off' };
    var ps = spots(c), redrawn = false;
    if (!ps.length) return { skip: 'no data point to hover' };
    for (var i = 0; i < ps.length; i++) {
      point(c.getDom(), ps[i][0], ps[i][1], box);
      await wait(150);
      if (gone(c)) { redrawn = true; break; }   // the page redrew its charts meanwhile (an animation started): hover the new drawing
      var t = tipOf(c);
      if (t) { c.dispatchAction({ type: 'hideTip' }); return { kind: 'ECharts', text: t }; }
    }
    if (!redrawn) return { kind: 'ECharts', text: '' };
    await settle(box);
  }
  return { kind: 'ECharts', text: '', error: 'the page kept redrawing this chart while it was hovered' };
}
function titleOf(m, h) {   /* a mark's own tooltip text: an SVG <title> on it or a group round it, or a title attribute */
  for (var e = m; e && e !== h && !(e.tagName && e.tagName.toLowerCase() === 'svg'); e = e.parentNode) {
    var t = Array.prototype.filter.call(e.children || [], function (x) { return x.tagName && x.tagName.toLowerCase() === 'title'; })[0];
    if (t && t.textContent.trim()) return clean(t.textContent);
    if (e.getAttribute && e.getAttribute('title')) return clean(e.getAttribute('title'));
  }
  return '';
}
function popups(h) {   /* visible HTML boxes with text: inside the drawing, or placed absolutely on the page */
  var inside = Array.prototype.slice.call(h.querySelectorAll('div, span, p'));
  var top = Array.prototype.filter.call(document.body.children, function (e) { var p = getComputedStyle(e).position; return p === 'absolute' || p === 'fixed'; });
  return inside.concat(top).filter(function (e) {
    if (e.closest('.item-sr')) return false;
    var s = getComputedStyle(e);
    return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0 && e.getClientRects().length > 0 && clean(e.innerText);
  });
}
async function hoverFree(box) {
  var h = box._holder || box, canvas = h.querySelector('canvas'), ch = canvas && window.Chart && window.Chart.getChart ? window.Chart.getChart(canvas) : null;
  if (ch) {
    var meta = ch.getDatasetMeta(0), pts = (meta && meta.data) || [];
    if (!pts.length) return { skip: 'nothing drawn' };
    var p = pts[Math.floor(pts.length / 2)], before = popups(h);
    var shown = function () {   /* an HTML readout that appeared, else the canvas's title */
      var f = popups(h).filter(function (e) { return before.indexOf(e) === -1; });
      f = f.filter(function (e) { return !f.some(function (g) { return g !== e && g.contains(e); }); });
      return f.length ? clean(f[0].innerText) : clean(canvas.getAttribute('title'));
    };
    point(canvas, p.x, p.y, box);
    await wait(150);
    var t = shown();
    /* Chart.js reads a mouse move on the next animation frame, and this hidden browser draws frames only now and then (a
       reader's browser draws one every few milliseconds): hand the chart the same move directly */
    if (!t && typeof ch._eventHandler === 'function') {
      var rc = canvas.getBoundingClientRect(), k = canvas.offsetWidth ? rc.width / canvas.offsetWidth : 1;
      ch._eventHandler({ type: 'mousemove', chart: ch, native: new MouseEvent('mousemove', { clientX: rc.left + p.x * k, clientY: rc.top + p.y * k }), x: p.x, y: p.y });
      await wait(50);
      t = shown();
    }
    var tt = ch.tooltip, drawn = tt && tt.opacity ? clean([].concat(tt.title || [], (tt.body || []).map(function (b) { return [].concat(b.before || [], b.lines || [], b.after || []).join(' '); })).join(' / ')) : '';
    canvas.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    if (t) return { kind: 'Chart.js', text: t };
    return { kind: 'Chart.js', text: drawn, fault: drawn ? 'the readout is drawn only on the canvas, where nothing can read it: give it an HTML tooltip (Chart.js external) or a title' : '' };
  }
  var r = h.getBoundingClientRect();
  var marks = Array.prototype.filter.call(h.querySelectorAll('rect, circle, ellipse, path, polygon'), function (m) {
    var b = m.getBoundingClientRect(), s = getComputedStyle(m);
    return b.width * b.height > 9 && s.pointerEvents !== 'none' && s.visibility !== 'hidden';
  });
  if (!marks.length) return { skip: 'no marks drawn' };
  var inner = function (m) { var b = m.getBoundingClientRect(), x = b.left + b.width / 2 - r.left, y = b.top + b.height / 2 - r.top; return x > r.width * 0.1 && x < r.width * 0.9 && y > r.height * 0.1 && y < r.height * 0.9; };
  var titled = marks.filter(function (m) { return titleOf(m, h); });
  var tries = titled.length ? [titled.filter(inner)[0] || titled[0]] : marks.filter(inner).slice(0, 6);
  for (var i = 0; i < tries.length; i++) {
    var m = tries[i], b = m.getBoundingClientRect(), before = popups(h), cx = b.left + b.width / 2, cy = b.top + b.height / 2, at = document.elementFromPoint(cx, cy);
    fire(at && h.contains(at) ? at : m, cx, cy);
    await wait(150);
    var fresh = popups(h).filter(function (e) { return before.indexOf(e) === -1; });
    fresh = fresh.filter(function (e) { return !fresh.some(function (f) { return f !== e && f.contains(e); }); });
    var t = fresh.length ? clean(fresh[0].innerText) : titleOf(m, h);
    ['mouseout', 'mouseleave'].forEach(function (x) { m.dispatchEvent(new MouseEvent(x, { bubbles: true })); });
    if (t) return { kind: 'drawing', text: t };
  }
  return { kind: 'drawing', text: '' };
}
async function hoverAll(scope, out) {
  var boxes = Array.prototype.slice.call(scope.querySelectorAll('.chart[data-echart], .chart[data-visual]'));
  for (var i = 0; i < boxes.length; i++) {
    var box = boxes[i], w = where(box), res;
    if (box._hovered) continue;
    if (document.body.getAttribute('data-hover') === 'off' || box.getAttribute('data-hover') === 'off') res = { skip: 'hover turned off' };
    else if (box.getBoundingClientRect().width < 20) res = { skip: 'not shown' };
    else if (box.getBoundingClientRect().height < 20) res = { kind: '', text: '', fault: 'the chart has no height where it sits, so nothing shows and there is nothing to hover' };
    else {
      box._hovered = true;
      box.scrollIntoView({ block: 'center' });
      await wait(30);
      try { res = box._holderKind === 'draw' ? await hoverFree(box) : await hoverEchart(box); } catch (e) { res = { kind: '?', text: '', error: String(e && e.message || e) }; }
      res.fault = res.error ? 'the hover check failed: ' + res.error : res.fault || fault(res.text);
    }
    out.push(Object.assign(w, res));
  }
}
return (async function () {
  var out = [];
  if (window.Reveal && Reveal.getSlides) {   /* a deck: each slide shown in turn, no transition */
    Reveal.configure({ transition: 'none', backgroundTransition: 'none' });
    var slides = Reveal.getSlides();
    for (var i = 0; i < slides.length; i++) { var x = Reveal.getIndices(slides[i]); Reveal.slide(x.h, x.v); await wait(250); await hoverAll(slides[i], out); }
  } else await hoverAll(document, out);
  return { charts: out };
})();`;
const NARROW_JS = PAGE_LIB + String.raw`
var de = document.documentElement, b = document.body, vw = window.innerWidth, ox = function (e) { return getComputedStyle(e).overflowX; };
var vo = ox(de) !== 'visible' ? ox(de) : ox(b), wide = Math.max(de.scrollWidth, b.scrollWidth);
var out = { width: vw, wide: wide, scrolls: wide > vw + 1 && !/hidden|clip/.test(vo), culprits: [] };
if (out.scrolls) {
  /* What sticks out past the window. Content inside an element that clips or scrolls by itself (a wide table in its own
     scroll box) cannot widen the page and is not counted; the page's width is its own scroll width. Each offender is the
     deepest element reaching its right edge (not the boxes round it), grouped by item and selector, widest first. */
  var inBox = function (e) { for (var a = e.parentElement; a && a !== b && a !== de; a = a.parentElement) if (/hidden|auto|scroll|clip/.test(ox(a))) return true; return false; };
  /* how far an element reaches: its box, or its own content (text, ::before and ::after) running out of it */
  var reach = function (e) { var r = e.getBoundingClientRect(); return Math.max(r.right, ox(e) === 'visible' && e.scrollWidth > e.clientWidth + 1 ? r.left + e.clientLeft + e.scrollWidth : 0); };
  var out1 = function (e) { var r = e.getBoundingClientRect(), x = reach(e); return x > vw + 1 && (r.width > 0 || r.height > 0) && !inBox(e) ? x : 0; };
  var sel = function (e) { return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''); };
  var groups = {}, order = [];
  Array.prototype.forEach.call(b.querySelectorAll('*'), function (e) {
    var right = out1(e);
    if (!right || Array.prototype.some.call(e.children, function (c) { return out1(c) >= right - 1; })) return;
    var w = where(e), s = sel(e) + (e.getBoundingClientRect().right <= vw + 1 ? ' (its text or ::before/::after)' : ''), key = w.item + ' ' + s, g = groups[key];
    if (!g) { g = groups[key] = { item: w.item, sel: s, right: 0, n: 0, at: [] }; order.push(g); }
    g.n++; g.right = Math.max(g.right, right); g.at.push(w);
  });
  order.sort(function (x, y) { return y.right - x.right; });
  out.culprits = order.map(function (g) { return { item: g.item, n: g.n, right: Math.round(g.right), what: g.sel + ' to ' + Math.round(g.right) + 'px', at: g.at }; });
}
return out;`;
/* the case a chart or element belongs to: report by section order (report.py), deck by slide file, dashboard by section id */
const bareSlide = f => String(f || '').replace(/^slides\/\d+[a-z]?-/, '');   // a slide file without its number (the deck renumbers, 01 becoming 001 past 99 slides)
function caseOf(tgt, w, order) {
  if (tgt === 'deck') return w.file ? results.find(r => r.tgt === 'deck' && (r.files || []).some(f => bareSlide(f) === bareSlide(w.file))) || null : null;
  const name = tgt === 'report' ? (w.sec >= 0 && order ? String(order[w.sec] || '').replace(/^s\d+_/, '') : '') : (String(w.dash || '').match(/^s\d+_(\w+)$/) || [])[1];
  if (!name) return null;
  return results.find(r => {
    if (r.tgt !== tgt) return false;
    const [id, v] = r.label.split(' ');
    return /^[A-Z]{2}-\d{2,}$/.test(id) && !!v && caseName(id, v === 'animation' ? 'anim' : v) === name;
  }) || null;
}
function pageLine(tgt, label, status, why) { const r = { tgt, label, status, why: String(why || '') }; results.push(r); say(r); }
function applyHover(tgt, b, order, page) {
  const label = `page check: hover on every chart (${page})`;
  if (!b) return pageLine(tgt, label, 'MANUAL', 'MANUAL: no Chrome or Edge to check it in a browser');
  if (b.error || !Array.isArray(b.charts)) return pageLine(tgt, label, 'FAIL', b.error || 'the hover check gave no result');
  const lost = [], skipped = b.charts.filter(c => c.skip).length;
  b.charts.filter(c => !c.skip).forEach(c => {
    const read = `hover ${c.item || 'chart'}: "${String(c.text || '')}"`, res = caseOf(tgt, c, order);
    if (!res) { if (c.fault) lost.push(`${c.item || 'a chart'}${c.file ? ' in ' + c.file : ''}: ${c.fault} ("${String(c.text || '')}")`); return; }
    if (res.status === 'FAIL') return;
    if (c.fault && res.status === 'MANUAL') res.why = `${res.why}; until then ${c.fault}: "${String(c.text || '')}"`;   // a required column still to give: its readout cannot be right yet
    else if (c.fault) { res.status = 'FAIL'; res.why = `${c.fault}: "${String(c.text || '')}"`; }
    else res.why = (res.why ? `${res.why}; ` : '') + read;
    say(res);
  });
  pageLine(tgt, label, lost.length ? 'FAIL' : 'PASS', `${b.charts.length - skipped} charts hovered, ${skipped} skipped (hidden or hover off)${lost.length ? '; not tied to a case: ' + lost.join('; ') : ''}`);
}
function applyNarrow(tgt, b, order, page) {
  const label = `page check: no sideways scroll at 390px (${page})`;
  if (!b) return pageLine(tgt, label, 'MANUAL', 'MANUAL: no Chrome or Edge to check it in a browser');
  if (b.error) return pageLine(tgt, label, 'FAIL', b.error);
  if (!b.scrolls) return pageLine(tgt, label, 'PASS', `window ${b.width}px, page ${b.wide}px${b.wide > b.width + 1 ? ' (wider, but it cannot scroll sideways)' : ''}`);
  // every case with something sticking out fails, with what it was; the page line lists each offender once, widest first
  (b.culprits || []).forEach(c => (c.at || [c]).forEach(w => { const res = caseOf(tgt, w, order); if (res && res.status !== 'FAIL') { res.status = 'FAIL'; res.why = `at 390px wide the page scrolls sideways: ${c.what} (window ${b.width}px)`; say(res); } }));
  pageLine(tgt, label, 'FAIL', `window ${b.width}px, page ${b.wide}px; sticking out, widest first: ${(b.culprits || []).map(c => `${c.what} in ${c.item || 'the page itself (no item)'}${c.n > 1 ? ` x${c.n}` : ''}`).join(', ')}`);
}
function pageChecks(tgt, at) {
  if (tgt === 'dashboard') return dashboardPageChecks(at);
  if (!fs.existsSync(at)) return;
  const order = tgt === 'report' ? mapOrder(path.dirname(at)) : null;
  const charts = (fs.readFileSync(at, 'utf8').match(/class="chart" data-(echart|visual)/g) || []).length;
  applyHover(tgt, browse(at, HOVER_JS, '1280,900', 20000 + charts * 900), order, path.basename(at));
  applyNarrow(tgt, atWidth(at, NARROW_JS, 390, 844), order, path.basename(at));
}
/* A page at a set width (a hidden Chrome window cannot be made narrower than about 500px, so the width is emulated through
   the DevTools protocol, as Tools/probe.mjs does for dashboards): the script's value, or { error }. */
const CDP_RUN = String.raw`
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const [exe, url, width, height, jsFile, prof] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const chrome = spawn(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--user-data-dir=' + prof, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
  let out;
  try {
    let port = null;
    for (let i = 0; i < 100 && !port; i++) { await sleep(150); try { port = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch (e) { /* not yet */ } }
    if (!port) throw new Error('Chrome did not open its DevTools port');
    const page = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find(t => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('no DevTools connection')); });
    let id = 0; const wait = {}, events = [];
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait[d.id]) { wait[d.id](d); delete wait[d.id]; } else if (d.method) events.push(d.method); };
    const send = (method, params = {}) => new Promise(ok => { const n = ++id; wait[n] = ok; ws.send(JSON.stringify({ id: n, method, params })); });
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url });
    for (let i = 0; i < 200 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
    await sleep(1200);
    const r = await send('Runtime.evaluate', { expression: '(function () {' + fs.readFileSync(jsFile, 'utf8') + '})()', returnByValue: true, awaitPromise: true });
    out = r.result && r.result.exceptionDetails ? { error: r.result.exceptionDetails.text + ' ' + ((r.result.exceptionDetails.exception || {}).description || '') } : (r.result && r.result.result && r.result.result.value) || { error: 'the page gave no result' };
    ws.close();
  } catch (e) { out = { error: String(e && e.message || e) }; }
  chrome.kill();
  console.log(JSON.stringify(out));
  process.exit(0);
})();`;
function atWidth(page, js, width, height) {
  if (!BROWSER) return null;
  const run = path.join(tmp, 'cdp-run.js'), jsFile = path.join(tmp, `cdp-${++browsed}.js`), prof = fs.mkdtempSync(path.join(tmp, 'browser-'));
  if (!fs.existsSync(run)) fs.writeFileSync(run, CDP_RUN);
  fs.writeFileSync(jsFile, js);
  const r = spawnSync(process.execPath, [run, BROWSER, require('url').pathToFileURL(page).href, String(width), String(height), jsFile, prof], { encoding: 'utf8', timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
  try { return JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch (e) { return { error: `the ${width}px check gave no result ${(r.stderr || '').trim().split('\n').pop() || ''}`.trim() }; }
}
function dashboardPageChecks(dash) {   // the overview page of a running dashboard, probed twice (probe.mjs reads with real clicks' browser)
  const probeJs = path.join(dash, 'Tools', 'probe.mjs');
  if (!fs.existsSync(probeJs)) return;
  fs.rmSync(path.join(dash, 'Data', '.dev.json'), { force: true });
  const dev = require('child_process').spawn(process.execPath, [path.join(dash, 'Tools', 'dev.mjs')], { cwd: dash, stdio: 'ignore' });
  for (let i = 0; i < 120 && !fs.existsSync(path.join(dash, 'Data', '.dev.json')); i++) spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},500)']);
  const go = (width, js) => {
    const f = path.join(tmp, `page-probe-${width}.json`);
    fs.writeFileSync(f, JSON.stringify({ width, height: 900, hash: 'tab=overview', steps: [{ settle: true }, { read: `(function () { ${js} })()`, as: 'out' }] }));
    const r = spawnSync(process.execPath, [probeJs, f], { cwd: dash, encoding: 'utf8', timeout: 600000, maxBuffer: 64 * 1024 * 1024 });
    const line = (r.stdout || '').split(/\r?\n/).reverse().find(l => { try { return 'ok' in JSON.parse(l); } catch (e) { return false; } });   // the probe's JSON line (page errors may follow it)
    try { const o = JSON.parse(line); return o.ok ? ((o.steps || []).find(s => s.as === 'out') || {}).value || { error: 'the probe read nothing' } : { error: o.error || 'the probe failed' }; }
    catch (e) { return { error: (r.stderr || r.stdout || 'no output').trim().split('\n').pop() }; }
  };
  try {
    applyHover('dashboard', go(1280, HOVER_JS), null, 'overview');
    applyNarrow('dashboard', go(390, NARROW_JS), null, 'overview');
  } finally {
    spawnSync(process.execPath, [path.join(dash, 'Tools', 'stop.mjs')], { cwd: dash, stdio: 'ignore' });
    try { dev.kill(); } catch (e) { /* stopped */ }
  }
}
const MH_SPOTS = ['title', 'description', 'prepared-by', 'date', 'period', 'logo'];
const CL_TESTS = {   // per control: blocks (=v|w: a target listed under v and w in --shows; #v: a row of its --rows table with data-value v;
  // ~text: a row holding that text (search); @v: section 1 listed under v). steps: [action, blocks shown after it]
  'CL-01': { blocks: { a: '=Region: All', b: '=Nobody' }, steps: [['', 'a'], ["c.querySelector('.lib-chip button').click()", ''],
    ["while (c.querySelector('.lib-chip button')) c.querySelector('.lib-chip button').click()", 'ab']] },
  'CL-02': { blocks: { a: '=m', b: '=q|y' }, steps: [['', 'b'], ["c.querySelector('[data-k=\"m\"]').click()", 'a']] },
  'CL-03': { blocks: { a: '#-5', b: '#3', c: '#12' }, steps: [['', 'abc'],
    ["var lo = c.querySelector('.cl-lo'), hi = c.querySelector('.cl-hi'); lo.value = 0; hi.value = 10; lo.dispatchEvent(new Event('input')); lo.dispatchEvent(new Event('change'))", 'b']] },
  'CL-04': { blocks: { a: '=primary', b: '=secondary' }, steps: [['', ''], ["c.querySelector('[data-value=\"secondary\"]').click()", 'b']] },   // one value: nothing pressed shows none
  'CL-05': { blocks: { a: '=all', b: '=north|south' }, steps: [['', 'a'], ["c.querySelector('[role=\"combobox\"]').click(); c.querySelector('[data-value=\"north\"]').click()", 'b']] },
  'CL-06': { blocks: { a: '=open', b: '=closed' }, steps: [['', 'a'], ["c.querySelector('.cl-clear').click()", 'ab'], ["c.querySelector('input[value=\"closed\"]').click()", 'b']] },
  'CL-07': { blocks: { a: '#2026-03', b: '#2026-07-15' }, steps: [['', 'ab'], ["c.querySelector('[data-range=\"3\"]').click()", 'b']] },
  'CL-08': { blocks: { a: '=true', b: '=false', s: '@true' }, steps: [['', 'as'], ['c.click()', 'b'], ['c.click()', 'as']] },
  'CL-09': { blocks: { a: '~North region', b: '~South region', c: '~East office' }, steps: [['', 'abc'],
    ["var i = c.querySelector('input'); i.value = 'south'; i.dispatchEvent(new Event('input')); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))", 'b']] },
};
const boxSpots = id => (pieceOf(id).visuals || []).map(v => v.spot).filter(sp => sp !== 'period');   // the boxes with their own script (figure, chart); the period box is filled from the page's data, no script (none for MH-03)
function reportFrame() {
  scope('report');
  const mhs = ofType('masthead'), shs = ofType('shell'), cls = ofType('control');
  if (!mhs.length && !shs.length && !cls.length) return;
  const rep = path.join(tmp, 'frame'), rp = path.join(rep, 'report.py'), page = path.join(rep, 'frame.html');
  if (!run('report', 'frame: new report (MH-03, SH-01)', PY, [path.join(skills, 'reports', 'scripts', 'new_report.py'), tmp, 'frame', '--title', 'Sweep', '--question', 'Can every masthead, shell and control be added?', '--source', `data=${csv}`, '--library', S.LIB], tmp).ok) return;
  const own1 = f => { try { return fs.readFileSync(path.join(rep, 'page', f), 'utf8').split(/\r?\n/)[0]; } catch (e) { return ''; } };   // line 1 of a page/ file names its library item
  if (!/SH-01/.test(own1('frame.html')) || !/MH-03/.test(own1('masthead.html'))) frameCase(results[results.length - 1], ['a new report does not start with SH-01 and MH-03 (line 1 of page/frame.html and page/masthead.html)']);
  const add = (n, a) => run('report', `frame: section ${n}`, PY, ['run.py', 'add-section', n, ...a], rep);
  add('bars', ['--use', 'CT-34', '--slot', 'label=region', '--slot', 'value=paid']);
  add('tiles', ['--use', 'HC-15', '--slot', 'label=region', '--slot', 'value=paid']);
  add('table', ['--use', 'TB-09', '--slot', 'label=product', '--slot', 'value=paid,allowed']);
  add('blocks', ['--own', 'html']);
  const mapFile = path.join(rep, 'page-map.json'), mapNow = () => JSON.parse(fs.readFileSync(mapFile, 'utf8'));
  const sec = n => (mapOrder(rep) || []).find(x => x.replace(/^s\d+_/, '') === n) || n;   // a section's id from its name
  const build = label => run('report', `frame: build (${label})`, PY, ['run.py', 'report'], rep);
  const pageHtml = mapFile;
  /* empty some of the masthead's words: they are set in page-map.json (title, description, prepared_by, date, logo); the period is a box, not a word */
  const emptySpots = names => {
    const m = mapNow();
    names.map(x => x.replace('-', '_')).filter(x => x in m && x !== 'period').forEach(x => { m[x] = ''; });
    fs.writeFileSync(mapFile, JSON.stringify(m, null, 2));
    return true;
  };

  // mastheads: the band's typed text kept, the period a box, then emptied spots leave no gap
  const gapJs = `var mh = document.querySelector('[data-masthead]'), bad = [], full = function (x) { return x.textContent.trim() || x.children.length; };
    Array.prototype.forEach.call(mh.querySelectorAll('[data-spot]'), function (s) {
      if (full(s)) { if (s.getBoundingClientRect().height <= 0) bad.push(s.getAttribute('data-spot') + ' is filled but not shown'); return; }
      var a = s; while (a.parentElement && a.parentElement !== mh && !Array.prototype.some.call(a.parentElement.querySelectorAll('[data-spot]'), full)) a = a.parentElement;
      if (a.getBoundingClientRect().height > 0) bad.push(s.getAttribute('data-spot') + ' is empty but leaves a gap'); });
    return { bad: bad };`;
  mhs.forEach(id => {
    const r = run('report', `${id} masthead`, PY, ['run.py', 'masthead', id], rep);
    if (!r.ok) return;
    if (boxSpots(id).length) {   // a masthead with figure and chart boxes (MH-01): its box scripts are copied, each box a MANUAL line
      const gone = boxSpots(id).filter(sp => !fs.existsSync(path.join(rep, 'page', `masthead.${sp}.visual.js`)));
      return frameCase(r.res, gone.length ? [`no page/masthead.<spot>.visual.js for ${gone.join(', ')}`] : []);
    }
    const spots = MH_SPOTS.filter(s => pieceOf(id).read('masthead.html').includes(`data-spot="${s}"`)), problems = [];
    if (!build(`${id}, every spot`).ok) return frameCase(r.res, ['the report did not build']);
    const html = fs.readFileSync(page, 'utf8'), mh = (html.match(/<!-- masthead [\s\S]*?<!-- \/masthead -->/) || [''])[0];
    if (!mh.includes(`data-item="${id}"`)) problems.push('the built page does not carry it');
    spots.forEach(s => { if (!mh.includes(`data-spot="${s}"`)) problems.push(`its ${s} spot is missing`); });
    if (/<button|class="chart"|data-echart/.test(mh)) problems.push('the sample buttons or a chart came along');
    if (/\{[a-z_][\w.]*[:|}]/i.test(mh.replace(/<script[\s\S]*?<\/script>/g, ''))) problems.push('a placeholder was left in it');
    let b = browse(page, gapJs);
    if (b && (b.error || b.bad.length)) problems.push(`every spot: ${b.error || b.bad.join(', ')}`);
    [['description', 'prepared-by'], ['description', 'prepared-by', 'date', 'period', 'logo']].forEach(empty => {
      const saved = fs.readFileSync(pageHtml, 'utf8');
      emptySpots(empty);
      if (!build(`${id}, ${empty.length} spots empty`).ok) problems.push('did not build with empty spots');
      else { b = browse(page, gapJs); if (b && (b.error || b.bad.length)) problems.push(`${empty.length} empty: ${b.error || b.bad.join(', ')}`); }
      fs.writeFileSync(pageHtml, saved);
    });
    frameCase(r.res, problems, true);
  });
  if (mhs.length) run('report', 'frame: masthead MH-03 back', PY, ['run.py', 'masthead', 'MH-03'], rep);

  // controls: each added with --shows (section ids) or --rows (a table's rows), then driven: its own data-shows hides and shows
  // the two sections it controls (a = bars, b = tiles)
  const tests = {};
  const A = sec('bars'), B = sec('tiles'), el = { a: A, b: B, s: A };
  cls.forEach((id, k) => {
    let n = id.toLowerCase().replace('-', ''); const spec = CL_TESTS[id], shows = {}, rowsFor = [];
    if (spec) Object.entries(spec.blocks).forEach(([b, v]) => {
      if (v[0] === '=') v.slice(1).split('|').forEach(x => { (shows[x] = shows[x] || []).push(el[b]); });
      else if (v[0] === '@') (shows[v.slice(1)] = shows[v.slice(1)] || []).push(A);
      else rowsFor.push(b);
    });
    // the new command: one `controls` line in the map (add-control is its shortcut); an option per value, or --shows for a toggle
    const toggle = id === 'CL-08';
    const optArgs = toggle ? ['--shows', [...new Set(shows.true || [])].join(',')] : Object.entries(shows).flatMap(([v, ts]) => ['--option', `${v}=${[...new Set(ts)].join(',')}`]);
    const showArgs = optArgs.concat(rowsFor.length ? ['--rows', sec('table')] : []);
    const r = run('report', `${id} control (${k % 2 ? 'in a section' : 'under the masthead'})`, PY, ['run.py', 'add-control', id, '--label', `Test ${id}`, '--place', k % 2 ? A : 'masthead', ...showArgs], rep);
    if (r.ok && toggle && shows.false) { const m = mapNow(); m.controls[m.controls.length - 1].shows_off = [...new Set(shows.false)]; fs.writeFileSync(mapFile, JSON.stringify(m, null, 2)); }
    if (r.ok) {   // one set of three files per kind, one line in the map
      const kind = (mapNow().controls.slice(-1)[0] || {}).kind, has = e => fs.existsSync(path.join(rep, 'controls', `${kind}.${e}`));
      const pr = [];
      if (!kind || !(has('html') && has('css') && has('js'))) pr.push('controls/<kind>.html, .css, .js are not all there');
      if (mapNow().controls.length !== k + 1) pr.push(`the map's controls list holds ${mapNow().controls.length} lines, want ${k + 1}`);
      if (pr.length) frameCase(r.res, pr);
      n = `${kind}-${mapNow().controls.filter(c => c.kind === kind).length}`;   // the instance's data-name on the built page
    }
    if (!spec) return frameCase(r.res, ['the sweep has no test for it: add one to CL_TESTS in sweep-add.js']);
    if (rowsFor.length) return;   // a row filter: added and built below, its rows not driven by this test
    const blocks = Object.fromEntries(Object.entries(spec.blocks).filter(([b, v]) => el[b] && !/^[#~]/.test(v)));
    tests[n] = { id, res: r.res, where: k % 2 ? 'section' : 'masthead', blocks, steps: spec.steps.map(([act, want]) => [act, want.split('').filter(ch => blocks[ch]).join('')]) };
  });
  if (Object.keys(tests).length && build('every control').ok) {
    const plan = Object.fromEntries(Object.entries(tests).map(([n, t]) => [n, { blocks: Object.keys(t.blocks), steps: t.steps }]));
    const b = browse(page, `var T = ${JSON.stringify(plan)}, EL = ${JSON.stringify(el)}, out = {};
      Object.keys(T).forEach(function (n) {
        var c = document.querySelector('[data-control][data-name="' + n + '"]');
        var r = out[n] = { where: !c ? 'missing' : c.closest('[data-spot="controls"]') ? 'masthead' : c.closest('section') ? 'section' : 'elsewhere', got: [] };
        if (!c) return;
        T[n].steps.forEach(function (s) {
          try { if (s[0]) (new Function('c', s[0]))(c); } catch (e) { r.got.push('error: ' + e.message); return; }
          r.got.push(T[n].blocks.filter(function (k) { var e = document.getElementById(EL[k]); return e && !e.closest('[hidden]') && e.getClientRects().length > 0; }).join(''));
        });
      });
      return out;`);
    Object.entries(tests).forEach(([n, t]) => {
      if (!b) return frameCase(t.res, [], true);
      const g = b.error ? null : b[n], p = [];
      if (!g) p.push(b.error || 'no result');
      else {
        if (g.where !== t.where) p.push(`it is ${g.where}, not ${t.where === 'masthead' ? 'under the masthead' : 'in its section'}`);
        t.steps.forEach(([act, want], i) => { if (g.got[i] !== want) p.push(`${i ? 'after step ' + i : 'at load'} shown "${g.got[i]}", want "${want}"`); });
      }
      if (b.pageErrors) p.push(`page errors: ${b.pageErrors}`);
      frameCase(t.res, p, true);
    });
  } else if (cls.length) build('controls');

  // shells: the menu or tabs built from the sections; every chart drawn (each tab's once shown)
  const shellJs = `var sh = document.querySelector('[data-shell]'), secs = Array.prototype.filter.call(sh.querySelector('[data-spot="sections"]').children, function (e) { return e.tagName === 'SECTION'; });
    var nav = sh.querySelector('[data-spot="nav"]'), r = { kind: sh.getAttribute('data-shell'), labels: secs.map(function (s) { return (s.getAttribute('data-label') || (s.querySelector('h2, h3') || {}).textContent || '').trim(); }), undrawn: [] };
    if (nav) r.nav = Array.prototype.map.call(nav.querySelectorAll('a, [role="tab"]'), function (a) { return a.textContent.trim(); });
    var tabs = Array.prototype.slice.call(sh.querySelectorAll('[role="tab"]'));
    function look(s) { Array.prototype.forEach.call(s.querySelectorAll('.chart[data-echart], .chart[data-visual]'), function (c) { var svg = c.querySelector('svg'); if (!(svg && svg.getBoundingClientRect().width > 50)) r.undrawn.push(s.id); }); }
    if (tabs.length) tabs.forEach(function (t, i) { t.click(); look(secs[i]); }); else secs.forEach(look);
    return r;`;
  shs.forEach(id => {
    const r = run('report', `${id} shell`, PY, ['run.py', 'shell', id], rep);
    if (!r.ok) return;
    if (!build(id).ok) return frameCase(r.res, ['the report did not build']);
    const html = fs.readFileSync(page, 'utf8'), problems = [];
    if (!new RegExp(`<!-- frame ${id} -->`).test(html) || !/<!-- masthead MH-03 -->/.test(html)) problems.push('the built page does not carry it with the masthead kept');
    if ((html.match(/<section class="sec" id="s\d+[^"]*"/g) || []).length !== 4) problems.push('the sections did not all land in it');
    const b = browse(page, shellJs), hasNav = /data-nav|data-spot="nav"/.test(pieceOf(id).read('frame.html'));
    if (b && b.error) problems.push(b.error);
    else if (b) {
      if (b.labels.length !== 5 || b.labels[0] !== 'The answer') problems.push(`its sections are ${b.labels.join(' | ')}`);
      if (hasNav && JSON.stringify(b.nav) !== JSON.stringify(b.labels)) problems.push(`its menu reads ${(b.nav || []).join(' | ')}, not ${b.labels.join(' | ')}`);
      if (b.echarts && b.undrawn.length) problems.push(`charts not drawn in ${[...new Set(b.undrawn)].join(', ')}`);
      if (b.pageErrors) problems.push(`page errors: ${b.pageErrors}`);
    }
    frameCase(r.res, problems, true);
  });

  // a motion on a bar chart section, and tabs with a nav: each one map line, the built page carries it
  if (!opt('--only')) {
    const mo = run('report', 'motion MO-02 --on a bar chart section', PY, ['run.py', 'motion', 'MO-02', '--on', A], rep);
    if (mo.ok) {
      const pr = [];
      if (!fs.existsSync(path.join(rep, 'motion')) || !fs.readdirSync(path.join(rep, 'motion')).length) pr.push('no file in motion/');
      if (!(mapNow().motion || {})[A]) pr.push(`the map's motion has no line for ${A}`);
      if (build('motion').ok && !/data-motion=/.test(fs.readFileSync(page, 'utf8'))) pr.push('the built page has no data-motion');
      frameCase(mo.res, pr, true);
    }
    const nv = run('report', 'tabs: nav NV-01 + tabs in the map', PY, ['run.py', 'nav', 'NV-01'], rep);
    if (nv.ok) {
      const m = mapNow(); m.tabs = [{ label: 'One', sections: [A] }, { label: 'Two', sections: [B, sec('table'), sec('blocks')] }]; fs.writeFileSync(mapFile, JSON.stringify(m, null, 2));
      const pr = [];
      if (build('tabs').ok) { const h = fs.readFileSync(page, 'utf8'); if (!/data-nav-kind="tabs"/.test(h) || !/role="tablist"/.test(h)) pr.push('the built page has no nav'); }
      else pr.push('the report did not build with tabs');
      frameCase(nv.res, pr, true);
    }
  }
}

/* ---------- deck: deck.js add / animate ---------- */
function deck() {
  scope('deck');
  const js = path.join(skills, 'presentation', 'scripts', 'deck.js'), d = path.join(tmp, 'deck');
  if (!run('deck', 'new deck', process.execPath, [js, 'new', d, '--title', 'Sweep'], tmp).ok) return;
  const add = (label, a, refuse) => run('deck', label, process.execPath, [js, ...a], tmp, refuse);
  const slides = ofType('slide'), withChart = slides.filter(id => pieceOf(id).visuals.some(v => v.spot === 'chart'));
  slides.forEach(id => add(ALL ? `${id} alone` : `${id} with data`, ALL ? ['add', d, id] : ['add', d, id, '--data', csv, ...slotArgs(noteOf('CT-34'), 'all')]));
  const free = [];   // freeform cases: [id, result, slide file], checked after the build
  ofType('chart', 'table', 'hero card').forEach(id => variants(id).forEach(v => {
    const r = add(`${id} ${v}`, ['add', d, id, '--data', csv, ...slotArgs(noteOf(id), v)]);
    if (isFree(id)) free.push([id, r.res, (r.lines.map(l => l.match(/^Added (slides\/\S+\.html)/)).find(Boolean) || [])[1]]);
  }));
  // text boxes (LY-10 to LY-15) added to a plain slide
  items.filter(i => i.h.type === 'layout' && /^LY-1[0-5]$/.test(i.h.id)).forEach(i => add(`${i.h.id} text box`, ['add', d, i.h.id, '--data', csv]));
  if (ALL) {
    const charts = ['CT-34', 'CT-35', 'CT-36', 'CT-02', 'CT-06'].filter(hasItem);
    // each slide's chart by its place among all the library's chart-spot slides, so a run with --only pairs them as a full run does
    const allWithChart = ALLITEMS.filter(i => i.h.type === 'slide' && i.piece.visuals.some(v => v.spot === 'chart')).map(i => i.h.id);
    withChart.forEach(id => { const c = charts[allWithChart.indexOf(id) % charts.length]; add(`${id} + ${c}`, ['add', d, id, c, '--data', csv, ...slotArgs(noteOf(c), 'all')]); });
    slides.filter(id => !withChart.includes(id)).forEach(id => add(`${id} + CT-34 (no chart spot)`, ['add', d, id, 'CT-34', '--data', csv, ...slotArgs(noteOf('CT-34'), 'all')]));
    ofType('animation').forEach(id => add(`${id} ${addable(id) ? 'animation' : 'refused (expected)'}`, ['add', d, id, '--data', csv, ...slotArgs(noteOf(id), 'all')], !addable(id)));
  }
  // a motion on a line chart slide: motion/<name>.js, a map line, data-motion on the built page
  const ln = hasItem('CT-35') && hasItem('MO-01') ? add('CT-35 line chart slide for a motion', ['add', d, 'CT-35', '--id', 'motion-line', '--data', csv, ...slotArgs(noteOf('CT-35'), 'all')]) : null;
  const mo = ln && ln.ok ? add('motion MO-01 --on a line chart slide', ['motion', d, 'MO-01', '--on', 'motion-line', '--no-build']) : null;
  const built = add('build', ['build', d]);
  if (mo && mo.ok && built.ok) {
    const map = JSON.parse(fs.readFileSync(path.join(d, 'page-map.json'), 'utf8')), mdir = path.join(d, 'motion'), pg = fs.readFileSync(path.join(d, 'presentation.html'), 'utf8');
    const p = [];
    if (!fs.existsSync(mdir) || !fs.readdirSync(mdir).some(f => /\.js$/.test(f))) p.push('no file in motion/');
    if (!map.motion || !map.motion['motion-line']) p.push('no motion line in page-map.json');
    if (!/data-motion/.test(pg)) p.push('the built page has no data-motion');
    const res = { tgt: 'deck', label: 'motion MO-01: file, map line, data-motion', status: p.length ? 'FAIL' : 'PASS', why: p.join('; ') };
    results.push(res); say(res);
  }
  if (built.ok && free.length) {   // each freeform slide: its rows; the deck's head loads its library once
    const page = fs.readFileSync(path.join(d, 'presentation.html'), 'utf8'), head = page.slice(0, page.indexOf('</head>'));
    free.forEach(([id, res, file]) => {
      if (res.status === 'FAIL') return;
      if (!file || !fs.existsSync(path.join(d, file))) return failCase(res, 'its slide file was not found');
      const at = page.indexOf(`<!-- ${file} -->`), next = at === -1 ? -1 : page.indexOf('<!-- slides/', at + 5);
      if (at === -1) return failCase(res, 'its slide is not in the built deck');
      const p = drawProblems(page.slice(at, next === -1 ? page.length : next));
      if (p.length) return failCase(res, p.join('; '));
      const lack = scriptsOf(id).filter(u => head.split(`<script src="${u}"`).length !== 2);
      if (lack.length) failCase(res, `the deck's head does not load ${lack.join(', ')} exactly once`);
    });
  }
  if (shots) add('check', ['check', d]);
  if (built.ok) pageChecks('deck', path.join(d, 'presentation.html'));   // PAGE CHECKS: hover on every chart, no sideways scroll at 390px (pageChecks)
  // the commentary warning of deck.js check: it fires on a chart slide whose bullets and text are still sample wording,
  // and never on a title slide (whose own text is sample wording too)
  const titleId = slides.find(id => id === 'FR-01'), chartId = withChart.find(id => id === 'LV-05') || withChart[0];
  if (ALL && titleId && chartId && hasItem('CT-34')) {
    const d2 = path.join(tmp, 'deck-commentary');
    if (run('deck', 'commentary: new deck', process.execPath, [js, 'new', d2, '--title', 'Commentary'], tmp).ok) {
      const fileOf = r => (r.lines.map(l => l.match(/^Added (slides\/\S+\.html)/)).find(Boolean) || [])[1];
      const tFile = fileOf(add(`commentary: ${titleId} title slide`, ['add', d2, titleId]));
      const cFile = fileOf(add(`commentary: ${chartId} + CT-34, commentary left as sample`, ['add', d2, chartId, 'CT-34', '--data', csv, ...slotArgs(noteOf('CT-34'), 'all')]));
      const r = spawnSync(process.execPath, [js, 'check', d2], { cwd: tmp, encoding: 'utf8', timeout: 300000 });
      const lines = `${r.stdout || ''}\n${r.stderr || ''}`.split(/\r?\n/).filter(l => / commentary: /.test(l)), p = [];
      if (!cFile || !lines.some(l => l.includes(cFile))) p.push(`no commentary warning on the chart slide (${cFile || 'its file not found'})`);
      if (tFile && lines.some(l => l.includes(tFile))) p.push('the commentary warning fired on the title slide');
      const res = { tgt: 'deck', label: 'commentary warning: chart slide yes, title slide no', status: p.length ? 'FAIL' : 'PASS', why: p.join('; ') };
      results.push(res);
      say(res);
    }
  }
}

/* ---------- dashboard: one scratch dashboard, every item, one check ---------- */
function dashboard() {
  scope('dashboard');
  const dash = path.join(tmp, 'dash');
  // one npm install for the whole sweep (the check loads the sections, which needs the packages)
  if (!run('dashboard', 'setup (one npm install)', PY, [path.join(skills, 'dashboard', 'tools', 'setup.py'), dash, '--title', 'Sweep', '--library', S.LIB], tmp).ok) return;
  fs.mkdirSync(path.join(dash, 'Data', 'Current'), { recursive: true });
  fs.copyFileSync(csv, path.join(dash, 'Data', 'Current', 'data.csv'));
  const ns = path.join(dash, 'Tools', 'new-section.mjs');
  const cases = {};
  let tabMade = false;   // the first section on a tab needs --new-tab "<Label>"
  const newTab = () => { if (tabMade) return []; tabMade = true; return ['--new-tab', 'Overview']; };
  ofType('chart', 'table', 'hero card').forEach(id => variants(id).forEach(v => { cases[caseName(id, v)] = run('dashboard', `${id} ${v}`, process.execPath, [ns, caseName(id, v), '--use', id, '--page', 'overview', ...newTab(), '--tables', 'data', ...slotArgs(noteOf(id), v)], dash).res; }));
  // the text items (LY-10 to LY-14: a section with no chart, figures from its analytic; LY-15: words beside a chart),
  // the first one placed at the top of its page (--top), as a summary is
  items.map(i => i.h.id).filter(id => /^LY-1[0-5]$/.test(id)).forEach((id, k) => { cases[caseName(id, 'text')] = run('dashboard', `${id} text section${k ? '' : ' (--top)'}`, process.execPath, [ns, caseName(id, 'text'), '--use', id, '--page', 'overview', ...newTab(), '--tables', 'data', ...(k ? [] : ['--top'])], dash).res; });
  // the check's errors name their section: each one fails the case that added it
  const chk = run('dashboard', 'check', process.execPath, [path.join(dash, 'Tools', 'check.mjs')], dash);
  chk.lines.filter(l => /^ERROR section s\d+_/.test(l)).forEach(l => { const c = cases[l.match(/^ERROR section s\d+_(\w+)/)[1]]; if (c && c.status !== 'FAIL') { c.status = 'FAIL'; c.why = `check: ${l.replace(/^ERROR section \S+\s*/, '')}`; say(c); } });
  // each visual drawing with another library: its script passed to Item, and its rows carrying every column its header names
  const secDir = path.join(dash, 'Src', 'Sections'), secFiles = fs.existsSync(secDir) ? fs.readdirSync(secDir) : [];
  ofType('chart').filter(isFree).forEach(id => variants(id).forEach(v => {
    const res = cases[caseName(id, v)], file = secFiles.find(f => f.replace(/^s\d+_/, '') === `${caseName(id, v)}.jsx`);
    if (!res || res.status === 'FAIL') return;
    if (!file) return failCase(res, 'its section file was not written');
    const src = fs.readFileSync(path.join(secDir, file), 'utf8'), vf = file.replace(/\.jsx$/, '.visual.js');
    if (!src.includes(`./${vf}?raw`) || !/script=\{visual\}/.test(src)) return failCase(res, 'the section does not pass its visual script to Item');
    if (!fs.existsSync(path.join(secDir, vf))) return failCase(res, `Src/Sections/${vf} was not written`);
    const hd = I.CORE.header(fs.readFileSync(path.join(secDir, vf), 'utf8'));
    const lack = scriptsOf(id).filter(u => !hd.loads.includes(u));
    if (lack.length) return failCase(res, `its script's // loads: line does not list ${lack.join(', ')}`);
    const shown = spawnSync(PY, [path.join('Analysis', 'check.py'), '--show', file.replace(/\.jsx$/, '')], { cwd: dash, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    let rows = []; try { rows = JSON.parse(shown.stdout).data.rows || []; } catch (e) { return failCase(res, 'its numbers did not come back from Analysis/check.py --show'); }
    if (!rows.length) return failCase(res, 'its numbers have no rows');
    const want = Object.values(hd.columns).flatMap(c => [].concat(c == null ? [] : c)).filter(c => typeof c === 'string');
    const miss = want.filter(c => !rows.some(r => c in r));
    if (miss.length) failCase(res, `its rows have no column ${miss.join(', ')} for its header`);
  }));
  dashboardFrame(dash);
  pageChecks('dashboard', dash);   // PAGE CHECKS: hover on every chart, no sideways scroll at 390px (pageChecks)
  if (shots) run('dashboard', 'build', process.execPath, [path.join(dash, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], dash);
}

/* ---------- dashboard frame: every masthead, shell and filter control, set up and used in the real page ----------
   In the scratch dashboard: three small sections on their own pages, a filter of each kind (npm run new-filter, one
   Src/Filters/<name>.filter.jsx each), then for each control a change made through it (clicks and keys in a headless
   browser, the dashboard's Tools/probe.mjs) must change what a section draws; each masthead (npm run masthead) keeps the
   text typed in Src/Shell/frame.html, draws every box, and its emptied spots leave no box; each shell (npm run shell)
   must navigate; one swap (npm run swap) must redraw. One case per control, masthead, shell and the swap. */
function dashboardFrame(dash) {
  const mine = id => items.some(i => i.h.id === id);   // an item of this run
  const probeJs = path.join(dash, 'Tools', 'probe.mjs');
  if (!fs.existsSync(probeJs) || !fs.existsSync(path.join(dash, 'Tools', 'frame.mjs'))) return;
  const ns = path.join(dash, 'Tools', 'new-section.mjs');
  const quiet = (a) => spawnSync(process.execPath, /^(new-section|swap|theme|fonts|cardframe|nav|motion|frame|new-filter|show|library)\.mjs$/.test(path.basename(a[0])) ? [...a, '--library', S.LIB] : a, { cwd: dash, encoding: 'utf8', timeout: 300000 });
  quiet([ns, 'ctl_bars', '--use', 'CT-34', '--page', 'controls', '--tables', 'data', '--slot', 'label=segment', '--slot', 'value=paid', '--keep-filter', '--new-tab', 'Controls']);
  quiet([ns, 'ctl_line', '--use', 'CT-35', '--page', 'controls', '--tables', 'data', '--slot', 'label=date', '--slot', 'value=paid']);
  quiet([ns, 'ctl_more', '--use', 'CT-34', '--page', 'more', '--tables', 'data', '--slot', 'label=product', '--slot', 'value=paid', '--keep-filter', '--new-tab', 'More']);
  const secs = fs.readdirSync(path.join(dash, 'Src', 'Sections'));
  const sid = (n) => (secs.find((f) => new RegExp(`^s\\d+_${n}\\.jsx$`).test(f)) || '').replace(/\.jsx$/, '');
  const [bars, line, more] = ['ctl_bars', 'ctl_line', 'ctl_more'].map(sid);
  /* filters (chart-scripts.md 14.6): one file each, Src/Filters/<name>.filter.jsx, written by npm run new-filter; the
     scratch dashboard's own starter filters go first so each name is free */
  const record = (label, why) => { const res = { tgt: 'dashboard', label, status: why ? 'FAIL' : 'PASS', why: why || '' }; results.push(res); say(res); };
  const nf = path.join(dash, 'Tools', 'new-filter.mjs'), fdir = path.join(dash, 'Src', 'Filters');
  if (fs.existsSync(fdir)) fs.readdirSync(fdir).filter((f) => /\.filter\.jsx$/.test(f)).forEach((f) => fs.rmSync(path.join(fdir, f)));
  [['region', 'CL-05', ['--column', 'region', '--label', 'Region']], ['product', 'CL-06', ['--column', 'product', '--label', 'Product']],
    ['when', 'CL-07', ['--column', 'date', '--label', 'Date']], ['find', 'CL-09', ['--column', 'segment', '--place', 'tab:controls', '--label', 'Find a segment']],
    ['new_only', 'CL-08', ['--column', 'segment', '--label', 'New only']], ['grain', 'CL-02', ['--type', 'period', '--label', 'Grain']],
    ['amount', 'CL-03', ['--column', 'paid', '--label', 'Paid']]].forEach(([name, use, more_]) => {
    if (!mine(use)) return;
    const r = quiet([nf, name, '--use', use, ...more_]);
    if (r.status !== 0 || !fs.existsSync(path.join(fdir, `${name}.filter.jsx`))) record(`${use} filter ${name}`, `npm run new-filter failed: ${((r.stdout || '') + (r.stderr || '')).trim().split('\n').pop()}`);
  });
  // the masthead's words are set in page-map.json (title, description, prepared_by, date), not typed in the frame
  const mapFile = path.join(dash, 'page-map.json');
  const frameFile = path.join(dash, 'Src', 'Shell', 'frame.html');
  const fields = { title: 'Sweep', description: 'Every item can be added', 'prepared-by': 'Sweep test', date: '1 July' };
  const setSpots = (vals) => {
    if (!fs.existsSync(mapFile)) return;
    const m = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
    Object.entries(vals).forEach(([s, v]) => { m[s.replace('-', '_')] = v; });
    fs.writeFileSync(mapFile, JSON.stringify(m, null, 2));
  };
  // one running dashboard for every probe (each probe opens a fresh page on it)
  fs.rmSync(path.join(dash, 'Data', '.dev.json'), { force: true });
  const dev = require('child_process').spawn(process.execPath, [path.join(dash, 'Tools', 'dev.mjs')], { cwd: dash, stdio: 'ignore' });
  for (let i = 0; i < 120 && !fs.existsSync(path.join(dash, 'Data', '.dev.json')); i++) spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},500)']);
  let n = 0;
  const probe = (hash, steps) => {   // -> { values: {as: value}, error }
    const f = path.join(tmp, `probe-${++n}.json`);
    fs.writeFileSync(f, JSON.stringify({ width: 1280, height: 900, hash, steps }));
    const r = spawnSync(process.execPath, [probeJs, f], { cwd: dash, encoding: 'utf8', timeout: 300000, maxBuffer: 64 * 1024 * 1024 });
    // the last line that parses as JSON (the probe's machine line; human lines may come before or after it)
    const line = (r.stdout || '').split(/\r?\n/).reverse().find(l => { try { return typeof JSON.parse(l) === 'object'; } catch (e) { return false; } });
    let out; try { out = JSON.parse(line); } catch (e) { out = { ok: false, error: (r.stderr || r.stdout || 'no output').trim().split('\n').pop() }; }
    return { values: Object.fromEntries((out.steps || []).filter((s) => s.as).map((s) => [s.as, s.value])), error: out.ok ? null : out.error || 'the probe failed' };
  };
  const texts = (id) => `[...document.querySelectorAll('#${id} svg text')].map(t => t.textContent).join(' ')`;
  const at = (name) => `[data-name='${name}']`;
  const page = 'tab=controls';
  try {
    // ---- each filter control: a change made through it changes what a section draws
    const controls = [
      ['CL-05', 'region (one value)', bars, [{ click: `${at('region')} .cl-trigger` }, { key: 'ArrowDown' }, { key: 'Enter' }]],
      ['CL-06', 'product (several values)', bars, [{ click: `${at('product')} .cl-trigger` }, { click: `${at('product')} input[type=checkbox]` }, { key: 'Escape' }]],
      ['CL-07', 'date (a range)', bars, [{ click: `${at('when')} [data-range='3']` }]],
      ['CL-09', 'find a region (search)', bars, [{ click: `${at('find')} input` }, { type: 'Nor' }, { key: 'Enter' }]],
      ['CL-08', 'new only (on/off)', bars, [{ click: `${at('new_only')}[role=switch]` }]],
      ['CL-02', 'grain (period switch)', line, [{ click: `${at('grain')} [data-k='q']` }]],
      // a click on the middle of the low slider moves it there: the rows below it drop out
      ['CL-03', 'paid (a number range)', bars, [{ click: `${at('amount')} input[type=range]` }]],
    ];
    for (const [id, what, sec, act] of controls.filter(c => mine(c[0]))) {
      const p = probe(page, [{ read: texts(sec), as: 'before' }, ...act, { settle: true }, { read: texts(sec), as: 'after' }]);
      record(`${id} control: ${what}`, p.error || (!p.values.before ? `section ${sec} drew nothing` : p.values.before === p.values.after ? `changing it through ${id} did not change what ${sec} draws` : ''));
    }
    // the chips (CL-01): one per filter in force; removing one sets it back and the section draws again
    const chips = `document.querySelectorAll('.dash-top .lib-chip, [data-masthead] .lib-chip').length`;
    const c = !mine('CL-01') ? { values: {} } : probe(`${page}&region=North&product=Gold`, [{ read: chips, as: 'n0' }, { read: texts(bars), as: 'before' }, { click: '.lib-chip button' }, { settle: true }, { read: chips, as: 'n1' }, { read: texts(bars), as: 'after' }]);
    if (mine('CL-01')) record('CL-01 control: chips of the filters in force', c.error || (c.values.n0 !== 2 ? `${c.values.n0} chips for 2 filters in force` : c.values.n1 !== 1 ? 'removing a chip did not remove it' : c.values.before === c.values.after ? 'removing a chip did not change what the section draws' : ''));

    // ---- each masthead (npm run masthead -- <id>): typed text kept, every box drawn (the period from "meta"); emptied spots leave no box
    const spot = (s) => `(document.querySelector("[data-masthead] [data-spot='${s}']") || {}).textContent`;
    const box = (s) => `(() => { const sp = document.querySelector("[data-masthead] [data-spot='${s}']"); if (!sp) return 'gone'; let el = sp; while (el.parentElement && !el.parentElement.matches('[data-masthead]') && el.parentElement.querySelectorAll('[data-spot]').length === 1) el = el.parentElement; return el.getClientRects().length === 0 || el.getBoundingClientRect().width * el.getBoundingClientRect().height === 0 ? 'none' : Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height); })()`;
    const boxes = `[...document.querySelectorAll('[data-masthead] [data-visual], [data-masthead] [data-visual-file]')].map(b => b.classList.contains('visual-failed') || !(b.textContent.trim() || b.querySelector('svg, canvas')) ? (b.getAttribute('data-spot') || '?') : '').filter(Boolean).join(', ')`;
    for (const id of ofType('masthead')) {
      const sw = quiet([path.join(dash, 'Tools', 'frame.mjs'), 'masthead', id]);
      if (sw.status !== 0) { record(`${id} masthead`, `npm run masthead failed: ${(sw.stdout || sw.stderr).trim().split('\n').pop()}`); continue; }
      if (boxSpots(id).length) {   // MH-01: box scripts copied to Src/Shell/<spot>.visual.js, a MANUAL line per box
        const gone = boxSpots(id).filter(sp => !fs.existsSync(path.join(dash, 'Src', 'Shell', `${sp}.visual.js`)));
        const man = [sw.stdout, sw.stderr].join('\n').split(/\r?\n/).filter(l => /^MANUAL:/.test(l.trim()));
        const res = { tgt: 'dashboard', label: `${id} masthead`, status: gone.length ? 'FAIL' : man.length ? 'MANUAL' : 'PASS', why: gone.length ? `no Src/Shell/<spot>.visual.js for ${gone.join(', ')}` : man[0] || '' };
        results.push(res); say(res);
        quiet([path.join(dash, 'Tools', 'frame.mjs'), 'masthead', 'MH-03']);
        continue;
      }
      setSpots(fields);
      const full = probe(page, [...Object.keys(fields).map((s) => ({ read: spot(s), as: s })), { read: boxes, as: 'undrawn' }]);
      const wrong = Object.entries(fields).filter(([k, v]) => full.values[k] !== undefined && full.values[k] !== null && full.values[k].trim() !== v).map(([k, v]) => `${k} shows "${full.values[k]}", not "${v}"`);
      if (full.values.undrawn) wrong.push(`its boxes in ${full.values.undrawn} drew nothing`);
      setSpots({ description: '', 'prepared-by': '' });
      const empty = probe(page, [{ read: box('description'), as: 'description' }, { read: box('prepared-by'), as: 'prepared-by' }]);
      const gaps = Object.entries(empty.values).filter(([, v]) => v !== 'none' && v !== 'gone').map(([k, v]) => `the emptied ${k} still takes ${v}px`);
      record(`${id} masthead`, full.error || empty.error || ((full.values.title || '').trim() !== 'Sweep' ? 'the title is not filled' : [...wrong, ...gaps].join('; ')));
    }
    setSpots(fields);

    // ---- swap (npm run swap): a section's visual replaced by another library item, its file and slots carried
    if (ALL) {
      const sw = quiet([path.join(dash, 'Tools', 'swap.mjs'), more, 'CT-44']);
      const vf = path.join(dash, 'Src', 'Sections', `${more}.visual.js`);
      const first = fs.existsSync(vf) ? fs.readFileSync(vf, 'utf8').split('\n')[0] : '';
      const p = sw.status === 0 ? probe('tab=more', [{ read: texts(more), as: 'drawn' }]) : null;
      record('swap: CT-34 to CT-44', sw.status !== 0 ? `npm run swap failed: ${((sw.stdout || '') + (sw.stderr || '')).trim().split('\n').pop()}`
        : !/^\/\/ CT-44 /.test(first) ? `${more}.visual.js line 1 is "${first}", not CT-44's` : !fs.existsSync(vf.replace(/\.js$/, '.old.txt')) ? 'the old script was not kept as .visual.old.txt'
        : p.error || (!p.values.drawn ? 'the swapped section draws nothing' : ''));
    }

    // ---- each shell: its navigation works
    for (const id of ofType('shell')) {
      const sw = quiet([path.join(dash, 'Tools', 'frame.mjs'), 'shell', id]);
      if (sw.status !== 0) { record(`${id} shell`, `npm run shell failed: ${(sw.stdout || sw.stderr).trim().split('\n').pop()}`); continue; }
      const kind = (/data-shell="([^"]+)"/.exec(fs.existsSync(frameFile) ? fs.readFileSync(frameFile, 'utf8') : '') || [])[1];   // the shell's block in frame.html
      let p, why;
      {
        p = probe('', [{ read: `!document.querySelector('[data-shell] .sh-main > section[hidden]') && document.querySelectorAll('.sh-group').length`, as: 'groups' }]);
        why = p.error || (!(p.values.groups >= 3) ? 'not every page is shown in the one scroll' : '');
      }
      record(`${id} shell (${kind})`, why);
    }
    // ---- each nav: npm run nav copies it and the page map names it
    for (const id of ofType('nav')) {
      const nv = quiet([path.join(dash, 'Tools', 'nav.mjs'), id]);
      const mapText = ['page-map.json', path.join('Src', 'page-map.json')].map(f => path.join(dash, f)).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join('');
      record(`${id} nav`, nv.status !== 0 ? `npm run nav failed: ${(nv.stdout || nv.stderr).trim().split('\n').pop()}` : !fs.existsSync(path.join(dash, 'Src', 'Shell', 'nav.html')) ? 'Src/Shell/nav.html was not written' : !/"nav"\s*:/.test(mapText) ? 'the page map has no nav line' : '');
    }
    // ---- one motion: npm run motion copies it to Src/Motion/ and a map line puts it on a bar-chart section; check says OK
    {
      const mo = quiet([path.join(dash, 'Tools', 'motion.mjs'), 'MO-02']);
      const m = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {};
      m.motion = Object.assign(m.motion || {}, { [bars]: 'grow' });
      fs.writeFileSync(mapFile, JSON.stringify(m, null, 2));
      const ck = quiet([path.join(dash, 'Tools', 'check.mjs')]);
      const last = (r) => ((r.stdout || r.stderr || '').trim().split('\n').pop());
      record('MO-02 motion', mo.status !== 0 ? `npm run motion failed: ${last(mo)}` : !fs.existsSync(path.join(dash, 'Src', 'Motion', 'grow.js')) ? 'Src/Motion/grow.js was not written'
        : ck.status !== 0 || /^ERROR/m.test(ck.stdout || '') ? `check failed: ${((ck.stdout || '').split('\n').find(l => /^ERROR/.test(l)) || last(ck)).trim()}` : '');
    }
  } finally {
    spawnSync(process.execPath, [path.join(dash, 'Tools', 'stop.mjs')], { cwd: dash, stdio: 'ignore' });
    try { dev.kill(); } catch (e) { /* stopped */ }
  }
}

/* ---------- run, then summarise ---------- */
({ report, deck, dashboard, all: () => { report(); deck(); dashboard(); } }[target] || (() => { console.error(`STOP: --target is report, deck, dashboard or all`); process.exit(1); }))();
const lines = results.map(r => `${r.status}\t${r.tgt}\t${r.label}\t${r.why}`);
const summary = ['', 'target     pass  manual  fail'];
[...new Set(results.map(r => r.tgt))].forEach(t => { const c = s => results.filter(r => r.tgt === t && r.status === s).length; summary.push(`${t.padEnd(10)} ${String(c('PASS')).padStart(4)}  ${String(c('MANUAL')).padStart(6)}  ${String(c('FAIL')).padStart(4)}`); });
const causes = {};
results.filter(r => r.status === 'FAIL').forEach(r => { const k = `${r.tgt}: ${r.why.replace(/\b[A-Z]{2}-\d{2}\b/g, '<id>').replace(/\b\w+_(all|optional_out|required_out|anim)\b/g, '<case>').slice(0, 140)}`; (causes[k] = causes[k] || []).push(r.label.split(' ')[0]); });
const causeLines = Object.keys(causes).map(k => `FAIL ${causes[k].length}x ${k}\n     ${[...new Set(causes[k])].join(' ')}`);
const file = path.join(tmp, 'results.txt');
fs.writeFileSync(file, lines.concat(summary, '', causeLines).join('\n') + '\n');
console.log(summary.concat('', causeLines, '', `Results: ${file}`).join('\n'));
process.exit(results.some(r => r.status === 'FAIL') ? 1 : 0);
