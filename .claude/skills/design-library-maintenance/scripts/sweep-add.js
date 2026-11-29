#!/usr/bin/env node

/**
 * Proves every library item can be added: makes a scratch report, deck and dashboard in a temp folder with made-up
 * data, adds every addable item by id through each skill's own add command (as a user would), builds, and prints one
 * line per case and a summary. Exit code 1 on any FAIL. No dependencies.
 *
 *   node sweep-add.js [--target report|deck|dashboard|all] [--only CT-34,TB-09] [--library <folder>] [--skills <.claude/skills>] [--shots]
 *
 * The library: --library, else design-library beside the .claude folder this skill sits in. The skills: --skills, else
 * the skills folder this skill sits in (.claude/skills).
 *
 * Cases for every chart, table and hero card: all slots given; optional slots left out; one required slot left out.
 * Decks also: every slide alone, a chart swapped into each slide with a chart spot, a chart given to each slide
 * without one, each animation as its own slide. Reports: every addable animation too.
 * Result: PASS (added, no MANUAL: line), MANUAL (added, with a MANUAL: line to edit by hand), FAIL (refused or broke).
 * Freeform charts (any drawing library, one draw function) run the same cases, then are checked where they landed: the
 * report's built section and the deck's slide hold rows keyed by slot name, the page loads the library files once, the
 * dashboard section hands its draw function to Item and its rows carry every column its slots name.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('./save-item.js');   // finds the library (--library, or design-library beside .claude)
const I = S.I;                          // <library>/support/item.js

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i === -1 ? undefined : args[i + 1]; };
const target = opt('--target') || 'all', only = opt('--only') ? opt('--only').split(',') : null, shots = args.includes('--shots');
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
    if (s.kind === 'figure') v = '100';
    else if (s.kind === 'text') v = /(^|-)(period|age)($|-)/.test(s.name) ? 'date' : text[t++ % text.length];   // time slots carry role names (build-index.js forbids month, year ...)
    else v = s.count === 'one or more' || s.count === 'any' ? [nums[n++ % 4], nums[n++ % 4]].join(',') : nums[n++ % 4];
    out.push('--slot', `${s.name}=${v}`);
  });
  return out;
}
const items = S.items().filter(i => !only || only.includes(i.h.id));
const ofType = (...ts) => items.filter(i => ts.includes(i.h.type)).map(i => i.h.id);
const noteOf = id => I.copyOf(I.get(id)).data || [];
const addable = id => !/^none/.test(I.get(id).h.fits || '');
const variants = id => { const n = noteOf(id); return ['all'].concat(n.some(s => s.count === 'optional' || s.count === 'any') ? ['optional-out'] : [], n.some(s => s.count === 'one' || s.count === 'one or more') ? ['required-out'] : []); };

/* ---------- running a case ---------- */
const results = [];
const say = res => console.log(`${res.status.padEnd(6)} ${res.tgt.padEnd(9)} ${res.label}${res.why ? '  ' + res.why : ''}`);
/* refuse: the case should be refused (AN-09): a refusal passes, an add fails. Returns { ok, lines }. */
function run(tgt, label, exe, argv, cwd, refuse) {
  const r = spawnSync(exe, argv, { cwd, encoding: 'utf8', timeout: 600000, shell: false });
  const lines = `${r.stdout || ''}\n${r.stderr || ''}`.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const manual = lines.find(l => /^MANUAL:/.test(l));
  const bad = !!(r.error || r.status !== 0);
  const err = r.error ? String(r.error.message) : lines.find(l => /^(STOP|ERROR)\b/.test(l)) || (lines.some(l => /^Traceback/.test(l)) && lines[lines.length - 1]) ||
    lines.find(l => /Error|refus|cannot/.test(l)) || lines[lines.length - 1] || `exit ${r.status}`;
  const res = refuse ? { tgt, label, status: bad ? 'PASS' : 'FAIL', why: bad ? `refused as expected: ${err}` : 'added, but it should be refused' }
    : { tgt, label, status: bad ? 'FAIL' : manual ? 'MANUAL' : 'PASS', why: bad ? err : manual || '' };
  res.why = res.why.slice(0, 200);
  results.push(res);
  say(res);
  return { ok: !bad, lines, res };
}
const caseName = (id, v) => `${id.toLowerCase().replace('-', '')}_${v.replace('-', '_')}`;

/* ---------- freeform items (any drawing library, one draw function): what was added must draw ----------
   An add that passes is checked once more where it landed: its data (application/draw+json) holds rows keyed by slot
   name, the page loads its library files, and the dashboard section carries its draw function. A miss turns the case
   into a FAIL with the reason. */
const isFree = id => !!I.copyOf(I.get(id)).draw;
const scriptsOf = id => I.copyOf(I.get(id)).scripts || [];
function drawProblems(text) {   // every drawing's data in a piece of HTML: parses, has rows, every row keyed by slot name
  const out = [], found = [...text.matchAll(/<script type="application\/draw\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  if (!found.length) return ['no drawing data (application/draw+json) where the item went'];
  found.forEach(m => {
    let d; try { d = JSON.parse(m[1]); } catch (e) { out.push(`drawing data does not parse: ${e.message}`); return; }
    if (!Array.isArray(d.rows) || !d.rows.length) out.push('drawing data has no rows');
    else if (!d.names || d.rows.some(r => Object.keys(r).some(k => !(k in d.names)))) out.push('drawing rows are not keyed by slot name');
  });
  return out;
}
function failCase(res, why) { if (!res || res.status === 'FAIL') return; res.status = 'FAIL'; res.why = `freeform: ${why}`.slice(0, 200); say(res); }

/* ---------- report: analysis add-section --use ---------- */
function report() {
  const rep = path.join(tmp, 'report');
  if (!run('report', 'new report', PY, [path.join(skills, 'reports', 'scripts', 'new_report.py'), tmp, 'report', '--title', 'Sweep', '--question', 'Can every item be added?', '--source', `data=${csv}`, '--library', S.LIB], tmp).ok) return;
  const free = {};   // case name -> its result, for the freeform check after the build
  ofType('chart', 'table', 'hero card').forEach(id => variants(id).forEach(v => { const r = run('report', `${id} ${v}`, PY, ['run.py', 'add-section', caseName(id, v), '--use', id, '--source', 'data', ...slotArgs(noteOf(id), v)], rep); if (isFree(id)) free[caseName(id, v)] = { id, res: r.res }; }));
  ofType('animation').forEach(id => run('report', `${id} ${addable(id) ? 'animation' : 'refused (expected)'}`, PY, ['run.py', 'add-section', caseName(id, 'anim'), '--use', id, '--source', 'data', ...slotArgs(noteOf(id), 'all')], rep, !addable(id)));
  // a user writes the headline and basis before building
  const rp = path.join(rep, 'report.py');
  fs.writeFileSync(rp, fs.readFileSync(rp, 'utf8').replace('"headline": "",', '"headline": "Every item can be added.",').replace('"basis": "",', '"basis": "Made-up data, six months.",'));
  const built = run('report', 'build (run.py report)', PY, ['run.py', 'report'], rep);
  if (built.ok && Object.keys(free).length) {   // each freeform section of the built page: its rows, and its library loaded once
    const page = fs.readFileSync(path.join(rep, 'report.html'), 'utf8');
    const order = [...fs.readFileSync(rp, 'utf8').matchAll(/"(s\d+_[a-z0-9_]+)"/g)].map(m => m[1]);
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
  if (shots) run('report', 'shot', PY, ['run.py', 'shot'], rep);
  reportFrame();
}

/* ---------- report: every masthead, shell and control on a small scratch report, checked where it landed ----------
   Mastheads: each field filled from report.py, and an emptied field leaves no gap (measured in a browser). Shells: the
   menu or tabs built from the sections, every chart drawn (each tab's when shown). Controls: each added (under the
   masthead or in a section), then driven in a browser; blocks marked data-when must show and hide as its value says.
   The browser checks need Chrome or Edge; without one those cases are MANUAL. */
const BROWSER = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  path.join(os.homedir(), 'AppData/Local/Google/Chrome/Application/chrome.exe'), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
let browsed = 0;
function browse(page, js) {   // the built page with a test script added, run headless; the script's return value, or { error }
  if (!BROWSER) return null;
  const f = page.replace(/\.html$/, `-test${++browsed}.html`), src = fs.readFileSync(page, 'utf8'), at = src.lastIndexOf('</body>');
  const test = `<script>window.addEventListener('load', function () { setTimeout(function () { var out;
    try { out = (function () { ${js} })(); } catch (e) { out = { error: String(e && e.message || e) }; }
    out = out || {}; out.pageErrors = document.documentElement.getAttribute('data-errors') || ''; out.echarts = !!window.echarts;
    document.documentElement.setAttribute('data-test', JSON.stringify(out)); }, 400); });</script>`;
  fs.writeFileSync(f, src.slice(0, at) + test + src.slice(at));
  const prof = fs.mkdtempSync(path.join(tmp, 'browser-'));
  const r = spawnSync(BROWSER, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${prof}`, '--virtual-time-budget=10000',
    '--window-size=1280,900', '--dump-dom', require('url').pathToFileURL(f).href], { encoding: 'utf8', timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
  const m = (r.stdout || '').match(/<html[^>]*?\sdata-test="([^"]*)"/);
  if (!m) return { error: 'the test page gave no result' };
  try { return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')); }
  catch (e) { return { error: `the test result does not parse: ${e.message}` }; }
}
function frameCase(res, problems, browserNeeded) {   // a case that added fine, judged by what was found where it landed
  if (!res || res.status === 'FAIL') return;
  if (problems.length) { res.status = 'FAIL'; res.why = problems.join('; ').slice(0, 200); say(res); }
  else if (browserNeeded && !BROWSER) { res.status = 'MANUAL'; res.why = 'MANUAL: no Chrome or Edge to check it in a browser'; say(res); }
}
const FIELDS = { title: ['TITLE', 'Sweep'], description: ['DESCRIPTION', 'Every item can be added, in one sentence.'], 'prepared-by': ['PREPARED_BY', 'Sweep team'],
  date: ['DATE', 'Sweep date'], period: ['PERIOD', 'Data through June'], logo: ['LOGO', 'logo.svg'] };
const CL_TESTS = {   // per control: blocks (=value: data-when="name=value"; #v: data-value; ~text: a search target; section: WHEN on section 1)
  'CL-01': { blocks: { a: '=Region: All', b: '=Nobody' }, steps: [['', 'a'], ["c.querySelector('.lib-chip button').click()", ''],
    ["while (c.querySelector('.lib-chip button')) c.querySelector('.lib-chip button').click()", 'ab']] },
  'CL-02': { blocks: { a: '=m', b: '=q|y' }, steps: [['', 'b'], ["c.querySelector('[data-k=\"m\"]').click()", 'a']] },
  'CL-03': { blocks: { a: '#-5', b: '#3', c: '#12' }, steps: [['', 'abc'],
    ["var lo = c.querySelector('#lo'), hi = c.querySelector('#hi'); lo.value = 0; hi.value = 10; lo.dispatchEvent(new Event('input')); lo.dispatchEvent(new Event('change'))", 'b']] },
  'CL-04': { blocks: { a: '=primary', b: '=secondary' }, steps: [['', 'ab'], ["c.querySelector('[data-value=\"secondary\"]').click()", 'b']] },
  'CL-05': { blocks: { a: '=all', b: '=north|south' }, steps: [['', 'a'], ["c.querySelector('[role=\"combobox\"]').click(); c.querySelector('[data-value=\"north\"]').click()", 'b']] },
  'CL-06': { blocks: { a: '=open', b: '=closed' }, steps: [['', 'a'], ["c.querySelector('.cl-clear').click()", 'ab'], ["c.querySelector('input[value=\"closed\"]').click()", 'b']] },
  'CL-07': { blocks: { a: '#2026-03', b: '#2026-07-15' }, steps: [['', 'ab'], ["c.querySelector('[data-range=\"3\"]').click()", 'b']] },
  'CL-08': { blocks: { a: '=true', b: '=false', s: 'section' }, steps: [['', 'as'], ['c.click()', 'b'], ['c.click()', 'as']] },
  'CL-09': { blocks: { a: '~North region', b: '~South region', c: '~East office' }, steps: [['', 'abc'],
    ["var i = c.querySelector('input'); i.value = 'south'; i.dispatchEvent(new Event('input')); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))", 'b']] },
};
function reportFrame() {
  const mhs = ofType('masthead'), shs = ofType('shell'), cls = ofType('control');
  if (!mhs.length && !shs.length && !cls.length) return;
  const rep = path.join(tmp, 'frame'), rp = path.join(rep, 'report.py'), page = path.join(rep, 'frame.html');
  if (!run('report', 'frame: new report (MH-03, SH-01)', PY, [path.join(skills, 'reports', 'scripts', 'new_report.py'), tmp, 'frame', '--title', 'Sweep', '--question', 'Can every masthead, shell and control be added?', '--source', `data=${csv}`, '--library', S.LIB], tmp).ok) return;
  const made = fs.readFileSync(path.join(rep, 'page.html'), 'utf8');
  if (!/<!-- frame SH-01 -->/.test(made) || !/<!-- masthead MH-03 -->/.test(made)) frameCase(results[results.length - 1], ['a new report does not start with SH-01 and MH-03']);
  const add = (n, a) => run('report', `frame: section ${n}`, PY, ['run.py', 'add-section', n, ...a], rep);
  add('bars', ['--use', 'CT-34', '--slot', 'label=region', '--slot', 'value=paid']);
  add('tiles', ['--use', 'HC-15', '--slot', 'label=region', '--slot', 'value=paid']);
  add('table', ['--use', 'TB-09', '--slot', 'label=product', '--slot', 'value=paid,allowed']);
  add('blocks', ['--own', 'html']);
  fs.writeFileSync(path.join(rep, 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40"><rect x="4" y="4" width="32" height="32" fill="currentColor"/></svg>');
  const setFields = vals => { let t = fs.readFileSync(rp, 'utf8'); Object.entries(vals).forEach(([k, v]) => { t = t.replace(new RegExp(`^${k} = .*$`, 'm'), `${k} = ${JSON.stringify(v)}`); }); fs.writeFileSync(rp, t); };
  let t0 = fs.readFileSync(rp, 'utf8').replace('"headline": "",', '"headline": "Every masthead, shell and control can be added.",').replace('"basis": "",', '"basis": "Made-up data, six months.",');
  fs.writeFileSync(rp, t0);
  const full = {}; Object.values(FIELDS).forEach(([k, v]) => { if (k !== 'TITLE') full[k] = v; });
  setFields(full);
  const build = label => run('report', `frame: build (${label})`, PY, ['run.py', 'report'], rep);

  // mastheads: every field where it belongs, then emptied fields leave no gap
  const gapJs = `var mh = document.querySelector('[data-masthead]'), bad = [], full = function (x) { return x.textContent.trim() || x.children.length; };
    Array.prototype.forEach.call(mh.querySelectorAll('[data-spot]'), function (s) {
      if (full(s)) { if (s.getBoundingClientRect().height <= 0) bad.push(s.getAttribute('data-spot') + ' is filled but not shown'); return; }
      var a = s; while (a.parentElement && a.parentElement !== mh && !Array.prototype.some.call(a.parentElement.querySelectorAll('[data-spot]'), full)) a = a.parentElement;
      if (a.getBoundingClientRect().height > 0) bad.push(s.getAttribute('data-spot') + ' is empty but leaves a gap'); });
    return { bad: bad };`;
  mhs.forEach(id => {
    const r = run('report', `${id} masthead`, PY, ['run.py', 'masthead', id], rep);
    if (!r.ok) return;
    const spots = Object.keys(FIELDS).filter(s => I.get(id).text.includes(`data-spot="${s}"`)), problems = [];
    setFields(full);
    if (!build(`${id}, every field`).ok) return frameCase(r.res, ['the report did not build']);
    const html = fs.readFileSync(page, 'utf8'), mh = (html.match(/<!-- masthead [\s\S]*?<!-- \/masthead -->/) || [''])[0];
    if (!mh.includes(`data-item="${id}"`)) problems.push('the built page does not carry it');
    spots.forEach(s => { const want = s === 'logo' ? '<svg' : s === 'title' ? 'Sweep' : FIELDS[s][1]; if (!new RegExp(`data-spot="${s}"[^>]*>\\s*${want.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(mh)) problems.push(`${s} not filled from ${FIELDS[s][0]}`); });
    if (/<button|class="chart"/.test(mh)) problems.push('the sample buttons or chart came along');
    let b = browse(page, gapJs);
    if (b && (b.error || b.bad.length)) problems.push(`every field: ${b.error || b.bad.join(', ')}`);
    [['DESCRIPTION', 'PREPARED_BY'], ['DESCRIPTION', 'PREPARED_BY', 'DATE', 'PERIOD', 'LOGO']].forEach(empty => {
      setFields(Object.fromEntries(empty.map(k => [k, ''])));
      if (!build(`${id}, ${empty.length} fields empty`).ok) return problems.push('did not build with empty fields');
      b = browse(page, gapJs);
      if (b && (b.error || b.bad.length)) problems.push(`${empty.length} empty: ${b.error || b.bad.join(', ')}`);
      setFields(full);
    });
    frameCase(r.res, problems, true);
  });
  run('report', 'frame: masthead MH-03 back', PY, ['run.py', 'masthead', 'MH-03'], rep);

  // controls: each added, then driven; blocks marked data-when show and hide by its value
  const tests = {};
  let blocks = '', when = '';
  cls.forEach((id, k) => {
    const n = id.toLowerCase().replace('-', ''), spec = CL_TESTS[id];
    const r = run('report', `${id} control (${k % 2 ? 'in a section' : 'under the masthead'})`, PY, ['run.py', 'add-control', n, '--use', id, ...(k % 2 ? ['--in', 'blocks'] : ['--under-masthead'])], rep);
    if (!spec) return frameCase(r.res, ['the sweep has no test for it: add one to CL_TESTS in sweep-add.js']);
    tests[n] = { id, res: r.res, where: k % 2 ? 'section' : 'masthead', blocks: spec.blocks, steps: spec.steps };
    Object.entries(spec.blocks).forEach(([b, v]) => {
      if (v === 'section') { when = `${n}=true`; return; }
      const attr = v[0] === '=' ? `data-when="${n}${v.replace(/"/g, '&quot;')}"` : v[0] === '#' ? `data-when="${n}" data-value="${v.slice(1)}"` : `data-when="${n}"`;
      blocks += `<div data-t="${n}-${b}" ${attr}>${v[0] === '~' ? v.slice(1) : `${n} ${b}`}</div>\n`;
    });
  });
  const own = fs.readdirSync(path.join(rep, 'sections')).find(f => /^s\d+_blocks\.py$/.test(f));
  fs.appendFileSync(path.join(rep, 'sections', own), `\nHTML = """<div class="lib-panel">\n${blocks}</div>"""\n`);
  const first = path.join(rep, 'sections', fs.readdirSync(path.join(rep, 'sections')).find(f => /^s1_/.test(f)));
  if (when) fs.writeFileSync(first, fs.readFileSync(first, 'utf8').replace(/^LAYOUT = /m, `WHEN = "${when}"\nLAYOUT = `));
  if (Object.keys(tests).length && build('every control').ok) {
    const plan = Object.fromEntries(Object.entries(tests).map(([n, t]) => [n, { blocks: Object.keys(t.blocks), steps: t.steps }]));
    const b = browse(page, `var T = ${JSON.stringify(plan)}, out = {};
      Object.keys(T).forEach(function (n) {
        var c = document.querySelector('[data-control][data-name="' + n + '"]');
        var r = out[n] = { where: !c ? 'missing' : c.closest('.report-controls') ? 'masthead' : c.closest('.sec-controls') ? 'section' : 'elsewhere', got: [] };
        if (!c) return;
        T[n].steps.forEach(function (s) {
          try { if (s[0]) (new Function('c', s[0]))(c); } catch (e) { r.got.push('error: ' + e.message); return; }
          r.got.push(T[n].blocks.filter(function (k) { var el = k === 's' ? document.getElementById('s1') : document.querySelector('[data-t="' + n + '-' + k + '"]'); return el && !el.closest('[data-off]'); }).join(''));
        });
        if (T[n].blocks.indexOf('s') !== -1) { var svg = document.querySelector('#s1 .chart svg'); r.drawn = !!svg && svg.getBoundingClientRect().width > 50; }
      });
      return out;`);
    Object.entries(tests).forEach(([n, t]) => {
      if (!b) return frameCase(t.res, [], true);
      const g = b.error ? null : b[n], p = [];
      if (!g) p.push(b.error || 'no result');
      else {
        if (g.where !== t.where) p.push(`it is ${g.where}, not ${t.where === 'masthead' ? 'under the masthead' : 'in its section'}`);
        t.steps.forEach(([act, want], i) => { if (g.got[i] !== want) p.push(`${i ? 'after step ' + i : 'at load'} shown "${g.got[i]}", want "${want}"`); });
        if ('drawn' in g && !g.drawn && b.echarts) p.push('the chart in the section it hid was not drawn again');
      }
      if (b.pageErrors) p.push(`page errors: ${b.pageErrors}`);
      frameCase(t.res, p, true);
    });
  }

  // shells: the menu or tabs built from the sections; every chart drawn (each tab's once shown)
  const shellJs = `var sh = document.querySelector('[data-shell]'), secs = Array.prototype.filter.call(sh.querySelector('[data-spot="sections"]').children, function (e) { return e.tagName === 'SECTION'; });
    var nav = sh.querySelector('[data-spot="nav"]'), r = { kind: sh.getAttribute('data-shell'), labels: secs.map(function (s) { return (s.getAttribute('data-label') || (s.querySelector('h2, h3') || {}).textContent || '').trim(); }), undrawn: [] };
    if (nav) r.nav = Array.prototype.map.call(nav.querySelectorAll('a, [role="tab"]'), function (a) { return a.textContent.trim(); });
    var tabs = Array.prototype.slice.call(sh.querySelectorAll('[role="tab"]'));
    function look(s) { Array.prototype.forEach.call(s.querySelectorAll('.chart[data-echart]'), function (c) { var svg = c.querySelector('svg'); if (!(svg && svg.getBoundingClientRect().width > 50)) r.undrawn.push(s.id); }); }
    if (tabs.length) tabs.forEach(function (t, i) { t.click(); look(secs[i]); }); else secs.forEach(look);
    return r;`;
  shs.forEach(id => {
    const r = run('report', `${id} shell`, PY, ['run.py', 'shell', id], rep);
    if (!r.ok) return;
    if (!build(id).ok) return frameCase(r.res, ['the report did not build']);
    const html = fs.readFileSync(page, 'utf8'), problems = [];
    if (!new RegExp(`<!-- frame ${id} -->`).test(html) || !/<!-- masthead MH-03 -->/.test(html)) problems.push('the built page does not carry it with the masthead kept');
    if ((html.match(/<section class="sec" id="s\d+"/g) || []).length !== 4) problems.push('the sections did not all land in it');
    const b = browse(page, shellJs), hasNav = I.get(id).text.includes('data-spot="nav"');
    if (b && b.error) problems.push(b.error);
    else if (b) {
      if (b.labels.length !== 5 || b.labels[0] !== 'The answer') problems.push(`its sections are ${b.labels.join(' | ')}`);
      if (hasNav && JSON.stringify(b.nav) !== JSON.stringify(b.labels)) problems.push(`its menu reads ${(b.nav || []).join(' | ')}, not ${b.labels.join(' | ')}`);
      if (b.echarts && b.undrawn.length) problems.push(`charts not drawn in ${[...new Set(b.undrawn)].join(', ')}`);
      if (b.pageErrors) problems.push(`page errors: ${b.pageErrors}`);
    }
    frameCase(r.res, problems, true);
  });
}

/* ---------- deck: deck.js add / animate ---------- */
function deck() {
  const js = path.join(skills, 'presentation', 'scripts', 'deck.js'), d = path.join(tmp, 'deck');
  if (!run('deck', 'new deck', process.execPath, [js, 'new', d, '--title', 'Sweep'], tmp).ok) return;
  const add = (label, a, refuse) => run('deck', label, process.execPath, [js, ...a], tmp, refuse);
  const slides = ofType('slide'), withChart = slides.filter(id => I.spotsOf(I.blockOf(I.get(id).text)).includes('chart'));
  slides.forEach(id => add(`${id} alone`, ['add', d, id]));
  const free = [];   // freeform cases: [id, result, slide file], checked after the build
  ofType('chart', 'table', 'hero card').forEach(id => variants(id).forEach(v => {
    const r = add(`${id} ${v}`, ['add', d, id, '--data', csv, ...slotArgs(noteOf(id), v)]);
    if (isFree(id)) free.push([id, r.res, (r.lines.map(l => l.match(/^Added (slides\/\S+\.html)/)).find(Boolean) || [])[1]]);
  }));
  const charts = ['CT-34', 'CT-35', 'CT-36', 'CT-02', 'CT-06'].filter(c => S.items().some(i => i.h.id === c));
  withChart.forEach((id, k) => { const c = charts[k % charts.length]; add(`${id} + ${c}`, ['add', d, id, c, '--data', csv, ...slotArgs(noteOf(c), 'all')]); });
  slides.filter(id => !withChart.includes(id)).forEach(id => add(`${id} + CT-34 (no chart spot)`, ['add', d, id, 'CT-34', '--data', csv, ...slotArgs(noteOf('CT-34'), 'all')]));
  ofType('animation').forEach(id => add(`${id} ${addable(id) ? 'animation' : 'refused (expected)'}`, ['animate', d, id, '--data', csv, ...slotArgs(noteOf(id), 'all')], !addable(id)));
  const built = add('build', ['build', d]);
  if (built.ok && free.length) {   // each freeform slide: its rows; the deck's head loads its library once
    const page = fs.readFileSync(path.join(d, 'presentation.html'), 'utf8'), head = page.slice(0, page.indexOf('</head>'));
    free.forEach(([id, res, file]) => {
      if (res.status === 'FAIL') return;
      if (!file || !fs.existsSync(path.join(d, file))) return failCase(res, 'its slide file was not found');
      const p = drawProblems(fs.readFileSync(path.join(d, file), 'utf8'));
      if (p.length) return failCase(res, p.join('; '));
      const lack = scriptsOf(id).filter(u => head.split(`<script src="${u}"`).length !== 2);
      if (lack.length) failCase(res, `the deck's head does not load ${lack.join(', ')} exactly once`);
    });
  }
  if (shots) add('check', ['check', d]);
}

/* ---------- dashboard: one scratch dashboard, every item, one check ---------- */
function dashboard() {
  const dash = path.join(tmp, 'dash');
  // one npm install for the whole sweep (the check loads the sections, which needs the packages)
  if (!run('dashboard', 'setup (one npm install)', PY, [path.join(skills, 'dashboard', 'tools', 'setup.py'), dash, '--title', 'Sweep', '--library', S.LIB], tmp).ok) return;
  fs.mkdirSync(path.join(dash, 'Data', 'Current'), { recursive: true });
  fs.copyFileSync(csv, path.join(dash, 'Data', 'Current', 'data.csv'));
  const ns = path.join(dash, 'Tools', 'new-section.mjs');
  const cases = {};
  ofType('chart', 'table', 'hero card').forEach(id => variants(id).forEach(v => { cases[caseName(id, v)] = run('dashboard', `${id} ${v}`, process.execPath, [ns, caseName(id, v), '--use', id, '--page', 'overview', '--tables', 'data', ...slotArgs(noteOf(id), v)], dash).res; }));
  // the check's errors name their section: each one fails the case that added it
  const chk = run('dashboard', 'check', process.execPath, [path.join(dash, 'Tools', 'check.mjs')], dash);
  chk.lines.filter(l => /^ERROR section s\d+_/.test(l)).forEach(l => { const c = cases[l.match(/^ERROR section s\d+_(\w+)/)[1]]; if (c && c.status !== 'FAIL') { c.status = 'FAIL'; c.why = `check: ${l.replace(/^ERROR section \S+\s*/, '')}`.slice(0, 200); say(c); } });
  // each freeform section: its own draw function wired to Item, its library listed, and its rows carrying every column its slots name
  const secDir = path.join(dash, 'Src', 'Sections'), secFiles = fs.existsSync(secDir) ? fs.readdirSync(secDir) : [];
  ofType('chart').filter(isFree).forEach(id => variants(id).forEach(v => {
    const res = cases[caseName(id, v)], file = secFiles.find(f => f.replace(/^s\d+_/, '') === `${caseName(id, v)}.jsx`);
    if (!res || res.status === 'FAIL') return;
    if (!file) return failCase(res, 'its section file was not written');
    const src = fs.readFileSync(path.join(secDir, file), 'utf8');
    if (!/\bfunction draw\(el, data, theme\)/.test(src) || !/draw=\{draw\} template=\{template\} scripts=\{scripts\}/.test(src)) return failCase(res, 'the section does not hand its draw function to Item');
    const lack = scriptsOf(id).filter(u => !src.includes(`'${u}'`));
    if (lack.length) return failCase(res, `the section does not list ${lack.join(', ')}`);
    let slots; try { slots = Function(`return ${(src.match(/^export const slots = (.*);$/m) || [])[1]}`)(); } catch (e) { return failCase(res, `its slots line does not read: ${e.message}`); }
    const shown = spawnSync(PY, [path.join('Analysis', 'check.py'), '--show', file.replace(/\.jsx$/, '')], { cwd: dash, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    let rows = []; try { rows = JSON.parse(shown.stdout).data.rows || []; } catch (e) { return failCase(res, 'its numbers did not come back from Analysis/check.py --show'); }
    if (!rows.length) return failCase(res, 'its numbers have no rows');
    const want = Object.values(slots || {}).flat().filter(c => typeof c === 'string' && c !== '*' && !/^-?\d+(\.\d+)?$/.test(c));
    const miss = want.filter(c => !rows.some(r => c in r));
    if (miss.length) failCase(res, `its rows have no column ${miss.join(', ')} for its slots`);
  }));
  dashboardFrame(dash);
  if (shots) run('dashboard', 'build', process.execPath, [path.join(dash, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], dash);
}

/* ---------- dashboard frame: every masthead, shell and filter control, set up and used in the real page ----------
   In the scratch dashboard: three small sections on their own pages, a filter of each kind, then for each control a
   change made through it (clicks and keys in a headless browser, the dashboard's Tools/probe.mjs) must change what a
   section draws; each masthead's fields must be filled, and its emptied fields leave no box; each shell's navigation
   must work. One case per control, masthead and shell. */
function dashboardFrame(dash) {
  const probeJs = path.join(dash, 'Tools', 'probe.mjs');
  if (!fs.existsSync(probeJs) || !fs.existsSync(path.join(dash, 'Tools', 'frame.mjs'))) return;
  const cfgFile = path.join(dash, 'dashboard.config.json');
  const ns = path.join(dash, 'Tools', 'new-section.mjs');
  const quiet = (a) => spawnSync(process.execPath, a, { cwd: dash, encoding: 'utf8', timeout: 300000 });
  quiet([ns, 'ctl_bars', '--use', 'CT-34', '--page', 'controls', '--new-tab', '--tables', 'data', '--slot', 'label=segment', '--slot', 'value=paid', '--keep-filter']);
  quiet([ns, 'ctl_line', '--use', 'CT-35', '--page', 'controls', '--tables', 'data', '--slot', 'label=date', '--slot', 'value=paid']);
  quiet([ns, 'ctl_more', '--use', 'CT-34', '--page', 'more', '--new-tab', '--tables', 'data', '--slot', 'label=product', '--slot', 'value=paid', '--keep-filter']);
  const secs = fs.readdirSync(path.join(dash, 'Src', 'Sections'));
  const sid = (n) => (secs.find((f) => new RegExp(`^s\\d+_${n}\\.jsx$`).test(f)) || '').replace(/\.jsx$/, '');
  const [bars, line, more] = ['ctl_bars', 'ctl_line', 'ctl_more'].map(sid);
  const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8').replace(/^﻿/, ''));
  const fields = { title: 'Sweep', description: 'Every item can be added', preparedBy: 'Sweep test', date: '1 July', period: 'Data through June' };
  Object.assign(cfg, fields);
  cfg.filters = { region: { label: 'Region', column: 'region' }, product: { label: 'Product', column: 'product', type: 'multi' },
    when: { label: 'Date', column: 'date', type: 'dates' }, find: { label: 'Find a region', column: 'region', type: 'search' },
    newOnly: { label: 'New only', column: 'segment', type: 'toggle', value: 'New' }, grain: { label: 'Grain', type: 'period' } };
  const saveCfg = () => fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + '\n');
  saveCfg();
  // one running dashboard for every probe (each probe opens a fresh page on it)
  fs.rmSync(path.join(dash, 'Data', '.dev.json'), { force: true });
  const dev = require('child_process').spawn(process.execPath, [path.join(dash, 'Tools', 'dev.mjs')], { cwd: dash, stdio: 'ignore' });
  for (let i = 0; i < 120 && !fs.existsSync(path.join(dash, 'Data', '.dev.json')); i++) spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},500)']);
  let n = 0;
  const probe = (hash, steps) => {   // -> { values: {as: value}, error }
    const f = path.join(tmp, `probe-${++n}.json`);
    fs.writeFileSync(f, JSON.stringify({ width: 1280, height: 900, hash, steps }));
    const r = spawnSync(process.execPath, [probeJs, f], { cwd: dash, encoding: 'utf8', timeout: 300000, maxBuffer: 64 * 1024 * 1024 });
    let out; try { out = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch (e) { out = { ok: false, error: (r.stderr || r.stdout || 'no output').trim().split('\n').pop() }; }
    return { values: Object.fromEntries((out.steps || []).filter((s) => s.as).map((s) => [s.as, s.value])), error: out.ok ? null : out.error || 'the probe failed' };
  };
  const record = (label, why) => { const res = { tgt: 'dashboard', label, status: why ? 'FAIL' : 'PASS', why: (why || '').slice(0, 200) }; results.push(res); say(res); };
  const texts = (id) => `[...document.querySelectorAll('#${id} svg text')].map(t => t.textContent).join(' ')`;
  const at = (name) => `.dash-top [data-name='${name}']`;
  const page = 'tab=controls';
  try {
    // ---- each filter control: a change made through it changes what a section draws
    const controls = [
      ['CL-05', 'region (one value)', bars, [{ click: `${at('region')} .cl-trigger` }, { key: 'ArrowDown' }, { key: 'Enter' }]],
      ['CL-06', 'product (several values)', bars, [{ click: `${at('product')} .cl-trigger` }, { click: `${at('product')} input[type=checkbox]` }, { key: 'Escape' }]],
      ['CL-07', 'date (a range)', bars, [{ click: `${at('when')} [data-range='3']` }]],
      ['CL-09', 'find a region (search)', bars, [{ click: `${at('find')} input` }, { type: 'Nor' }, { key: 'Enter' }]],
      ['CL-08', 'new only (on/off)', bars, [{ click: `${at('newOnly')}[role=switch]` }]],
      ['CL-02', 'grain (period switch)', line, [{ click: `${at('grain')} [data-k='q']` }]],
    ];
    for (const [id, what, sec, act] of controls) {
      const p = probe(page, [{ read: texts(sec), as: 'before' }, ...act, { settle: true }, { read: texts(sec), as: 'after' }]);
      record(`${id} control: ${what}`, p.error || (!p.values.before ? `section ${sec} drew nothing` : p.values.before === p.values.after ? `changing it through ${id} did not change what ${sec} draws` : ''));
    }
    // the chips (CL-01): one per filter in force; removing one sets it back and the section draws again
    const chips = `document.querySelectorAll('.dash-top .lib-chip, [data-masthead] .lib-chip').length`;
    const c = probe(`${page}&region=North&product=Gold`, [{ read: chips, as: 'n0' }, { read: texts(bars), as: 'before' }, { click: '.lib-chip button' }, { settle: true }, { read: chips, as: 'n1' }, { read: texts(bars), as: 'after' }]);
    record('CL-01 control: chips of the filters in force', c.error || (c.values.n0 !== 2 ? `${c.values.n0} chips for 2 filters in force` : c.values.n1 !== 1 ? 'removing a chip did not remove it' : c.values.before === c.values.after ? 'removing a chip did not change what the section draws' : ''));

    // ---- each masthead: fields filled; emptied fields leave no box
    const spot = (s) => `(document.querySelector("[data-masthead] [data-spot='${s}']") || {}).textContent`;
    const box = (s) => `(() => { const sp = document.querySelector("[data-masthead] [data-spot='${s}']"); if (!sp) return 'gone'; let el = sp; while (el.parentElement && !el.parentElement.matches('[data-masthead]') && el.parentElement.querySelectorAll('[data-spot]').length === 1) el = el.parentElement; return el.getClientRects().length === 0 || el.getBoundingClientRect().width * el.getBoundingClientRect().height === 0 ? 'none' : Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height); })()`;
    for (const id of ofType('masthead')) {
      const sw = quiet([path.join(dash, 'Tools', 'frame.mjs'), 'masthead', id]);
      if (sw.status !== 0) { record(`${id} masthead`, `npm run masthead failed: ${(sw.stdout || sw.stderr).trim().split('\n').pop()}`); continue; }
      Object.assign(cfg, fields); saveCfg();
      const full = probe(page, ['title', 'description', 'prepared-by', 'date', 'period'].map((s) => ({ read: spot(s), as: s })));
      const want = { title: fields.title, description: fields.description, 'prepared-by': fields.preparedBy, date: fields.date, period: fields.period };
      const wrong = Object.entries(want).filter(([k, v]) => full.values[k] !== undefined && full.values[k] !== v).map(([k, v]) => `${k} shows "${full.values[k]}", not "${v}"`);
      cfg.description = ''; cfg.preparedBy = ''; saveCfg();
      const empty = probe(page, [{ read: box('description'), as: 'description' }, { read: box('prepared-by'), as: 'prepared-by' }]);
      const gaps = Object.entries(empty.values).filter(([, v]) => v !== 'none' && v !== 'gone').map(([k, v]) => `the emptied ${k} still takes ${v}px`);
      record(`${id} masthead`, full.error || empty.error || (full.values.title !== 'Sweep' ? 'the title is not filled' : [...wrong, ...gaps].join('; ')));
    }
    Object.assign(cfg, fields); saveCfg();

    // ---- each shell: its navigation works
    for (const id of ofType('shell')) {
      const sw = quiet([path.join(dash, 'Tools', 'frame.mjs'), 'shell', id]);
      if (sw.status !== 0) { record(`${id} shell`, `npm run shell failed: ${(sw.stdout || sw.stderr).trim().split('\n').pop()}`); continue; }
      const kind = (/export const kind = '([^']+)'/.exec(fs.readFileSync(path.join(dash, 'Src', 'Shell', 'shell.jsx'), 'utf8')) || [])[1];
      let p, why;
      if (kind === 'tabs') {
        p = probe(page, [{ click: '#tab-more' }, { settle: true },
          { read: `!document.querySelector('#page-more').hidden && document.querySelector('#page-controls').hidden`, as: 'switched' },
          { read: `(document.querySelector('#${more} .chart svg') || {}).clientWidth || 0`, as: 'drawn' },
          { key: 'ArrowLeft' }, { settle: true },
          { read: `document.activeElement.id === 'tab-controls' && document.querySelector('#tab-controls').getAttribute('aria-selected') === 'true'`, as: 'keys' },
          { read: `(document.querySelector('#${bars} .chart svg') || {}).clientWidth || 0`, as: 'back' }]);
        why = p.error || (!p.values.switched ? 'clicking a tab did not show its page' : !(p.values.drawn > 0) ? 'a section first shown by a tab has no drawing' : !p.values.keys ? 'the arrow key did not move to the next tab' : !(p.values.back > 0) ? 'a section shown again has no drawing' : '');
      } else if (kind === 'side-menu') {
        p = probe('', [{ read: `document.querySelectorAll('.sh-nav a').length === document.querySelectorAll('section.section').length`, as: 'links' },
          { click: '.sh-nav a:last-of-type' }, { wait: 1200 },
          { read: `(document.querySelector('.sh-nav a[aria-current]') || {}).textContent === [...document.querySelectorAll('.sh-nav a')].pop().textContent`, as: 'marked' }]);
        why = p.error || (!p.values.links ? 'the menu does not have one link per section' : !p.values.marked ? 'a click on a link did not mark it' : '');
      } else {
        p = probe('', [{ read: `!document.querySelector('[data-shell] .sh-main > section[hidden]') && document.querySelectorAll('.sh-group').length`, as: 'groups' }]);
        why = p.error || (!(p.values.groups >= 3) ? 'not every page is shown in the one scroll' : '');
      }
      record(`${id} shell (${kind})`, why);
    }
    quiet([path.join(dash, 'Tools', 'frame.mjs'), 'shell', 'SH-03']);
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
