/**
 * Folder items: themes, shells, mastheads, controls, navs, motions, slide effects, slides, layouts and text boxes (one folder per item). Part of support/item.js,
 * which loads it and re-exports what it returns: pieces, pieceOf, readPiece, previewOf, filesOf, runPiece, parseThemeCss, pieceTheme, sizeOf.
 * A folder items/<type folder>/<id>-<name>/ holds item.md, the piece's .html .css .js (a control or nav: one control.js or nav.js
 * holding all three, split by splitOneFile), one <spot>.visual.js per box and sample.json (a text box: text.visual.js alone, its
 * styles inside it as export const css)
 * (shape: .claude/skills/design-plus/references/add-an-item.md). The checks are in that skill's build-index.js (pieceProblems).
 * previewOf(p) is the page the gallery and item.js shot draw from these files; it loads the shared engine, tokens and kit styles from support/.
 */
const fs = require('fs');
const path = require('path');

module.exports = function (I) {
  const LIB = I.LIB;
  const DIRS = { theme: 'themes', shell: 'shells', masthead: 'mastheads', control: 'controls', nav: 'nav', motion: 'motion', effect: 'effects', slide: 'slides', layout: 'layout', 'font-set': 'font-sets', 'card-frame': 'card-frames' };
  const TYPES = Object.keys(DIRS);
  const FOLDER = /^([A-Z]{2}-\d{2,})-(.+)$/;
  const ECHARTS = 'https://cdn.jsdelivr.net/npm/echarts@6.1.0/dist/echarts.min.js';
  const NOT_COPIED = ['item.md', 'sample.json', 'preview.html'];

  /* item.md: "key: value" lines */
  function readMd(text) {
    const h = {};
    String(text || '').split(/\r?\n/).forEach(l => { const k = l.match(/^(\w+):\s*(.*)$/); if (k) h[k[1]] = k[2].trim(); });
    return h;
  }
  /* places: "title; description (optional); period (optional, box)" -> [{ name, optional, box }] */
  function parsePlaces(line) {
    return String(line || '').split(';').map(s => s.trim()).filter(Boolean).map(s => {
      const m = s.match(/^([\w-]+)(?:\s*\(([^)]*)\))?$/);
      const flags = m && m[2] ? m[2].split(',').map(x => x.trim()) : [];
      return m ? { name: m[1], optional: flags.includes('optional'), box: flags.includes('box') } : { bad: s };
    });
  }
  const placesIn = text => [...new Set([...String(text || '').matchAll(/\{\{([A-Za-z][\w-]*)\}\}/g)].map(m => m[1]))];

  /* a control or nav is one file (control.js, nav.js): its top comments, export const html = `...`; export const css = `...`;
     then its behaviour. -> { html, css, js }: html and css as the text inside the quotes (null when missing), js the file
     without the two exports, as a page runs it */
  const ONE_FILE = { control: 'control.js', nav: 'nav.js' };
  function splitOneFile(text) {
    let js = String(text || '').split('\r\n').join('\n');
    const take = name => {
      const m = js.match(new RegExp('^export const ' + name + ' = `\\n?([\\s\\S]*?)`;[ \\t]*\\n(?:[ \\t]*\\n)?', 'm'));
      if (!m) return null;
      js = js.replace(m[0], '');
      return m[1];
    };
    const html = take('html'), css = take('css');
    return { html, css, js };
  }

  /* ---------- one-file items: items/<type folder>/<id>-<name>.<ext> (a text box .visual.js; a theme, font set, card frame or
     slide effect .css; a motion, control or nav .js). Its top comment lines replace item.md: line 1 "<id> <name>, copied from the
     design library. Edit freely.", "Use for ...", then "<key>: <value>" lines (data, sits, fonts, kind, options, settings, places,
     fits, acts ...); a control, nav or motion also "sample: {json}", read only by the preview. As comments in the file's own
     syntax (// lines, or one-line css comments). The file is read as a folder of one file named for its role (ROLE), so
     every folder check reads it the same way. ---------- */
  const ROLE = { theme: 'theme.css', 'font-set': 'fonts.css', 'card-frame': 'frame.css', effect: 'effect.css', motion: 'motion.js', control: 'control.js', nav: 'nav.js', layout: 'text.visual.js' };
  const ONE = /^([A-Z]{2}-\d{2,})-(.+?)(\.visual\.js|\.css|\.js)$/;
  const EXT_OF = t => (t === 'layout' ? '.visual.js' : /\.css$/.test(ROLE[t] || '') ? '.css' : '.js');
  const TYPE_OF_DIR = Object.fromEntries(Object.entries(DIRS).map(([t, d]) => [d, t]));
  const LINE_ONE = /^([A-Z]{2}-\d{2,}) (\S+), copied from the design library\. Edit freely\.$/;
  const TOP_KEYS = ['data', 'recipe', 'loads', 'maps', 'sits', 'fonts', 'kind', 'options', 'settings', 'places', 'fits', 'acts', 'boxes', 'frames', 'sample'];
  /* the top comment lines of a file, as their text: // lines (a .js), or one-line comments (a .css) */
  function topLines(text) {
    const out = [];
    for (const l of String(text || '').split('\n')) {
      const m = /^\/\/ ?(.*)$/.exec(l) || /^\/\* (.*) \*\/\s*$/.exec(l);
      if (!m) break;
      out.push(m[1].trim());
    }
    return out;
  }
  function readTop(lines) {
    const h = {};
    lines.forEach((t, i) => {
      let m;
      if (i === 0 && (m = LINE_ONE.exec(t))) { h.id = m[1]; h.name = m[2]; }
      else if (!h.purpose && /^(Use for|WRITE)\b/.test(t)) h.purpose = t;
      else if ((m = /^(\w+):\s*(.*)$/.exec(t)) && TOP_KEYS.includes(m[1]) && h[m[1]] === undefined) h[m[1]] = m[2].trim();
    });
    return h;
  }
  /* a file's text without its top comment lines (what a theme's tokens, a frame's or font set's css are) */
  const bodyOf = text => { const n = topLines(text).length; return String(text || '').split('\n').slice(n).join('\n'); };
  /* a visual file without one named export block (export const sample = ...), as splitVisual reads blocks */
  function dropExport(text, name) {
    const lines = String(text || '').split('\n'), i = lines.findIndex(l => new RegExp(`^export const ${name}\\s*=`).test(l));
    if (i === -1) return text;
    let j = i;
    if (!/;\s*$/.test(lines[i])) while (j < lines.length && !/^(`|\]|\})?;$/.test(lines[j])) j++;
    let a = i, b = j + 1;
    if (b < lines.length && !lines[b].trim()) b++;
    return lines.slice(0, a).concat(lines.slice(b)).join('\n');
  }
  /* a .visual.js file's own sample rows (export const sample): { sample: [...] }, or its sets when the export is an object */
  function sampleOf(text) {
    try { const sp = I.splitVisual(text); if (!sp.names.includes('sample')) return null; const ex = I.visualExports(text, ['sample']).sample; return Array.isArray(ex) ? { sample: ex } : ex; }
    catch (e) { return { error: e.message }; }
  }
  function visualFile(spot, file, full, ownId) {
    const id = (full.match(/^\/\/ ([A-Z]{2}-\d{2,}) /) || [])[1] || null, s = sampleOf(full);
    return { spot, file, text: dropExport(full, 'sample'), full, id, own: id === ownId, rows: s && !s.error ? s : null, rowsError: s && s.error ? s.error : null };
  }
  /* a slide's spot naming a library chart or table: drawn from that item's own script (copyOf), with the slide's preview data
     from sample.json "spots": { "<spot>": { "consts": { <the consts that differ> }, "sample": [ rows ] } } */
  const NAMED = {};
  const CONST_LINE = /^(\s*const\s+([A-Za-z_$][\w$]*)\s*=\s*)("(?:[^"\\]|\\.)*"|\[[^\]]*\]|\{[^}]*\}|-?\d[\d.eE+-]*|null)(\s*;?.*)$/;
  function namedScript(id, consts) {
    if (!(id in NAMED)) { try { NAMED[id] = I.copyOf(I.get(id)).script || null; } catch (e) { NAMED[id] = null; } }
    let s = NAMED[id];
    if (!s) return null;
    if (consts && Object.keys(consts).length) {
      const lines = s.split('\n'), n = I.CORE.header(s).lines;
      for (let i = 0; i < n; i++) { const m = CONST_LINE.exec(lines[i]); if (m && m[2] in consts) lines[i] = m[1] + JSON.stringify(consts[m[2]]) + m[4].replace(/^[^;]*/, ''); }
      s = lines.join('\n');
    }
    return s;
  }
  function slideVisuals(html, sample) {
    const out = [];
    I.walk(I.parse(html || ''), n => {
      const spot = I.attr(n, 'data-spot'), id = I.attr(n, 'data-item');
      if (!spot || !id || n.tag === '#root') return;
      const spec = ((sample || {}).spots || {})[spot] || {}, consts = spec.consts || {};
      const rows = Object.fromEntries(Object.entries(spec).filter(([k]) => k !== 'consts'));
      const text = namedScript(id, consts);
      let own = null; if (!Object.keys(rows).length) { try { own = sampleOf(I.get(id).src); } catch (e) { own = null; } }
      out.push({ spot, file: null, text: text || '', id, own: false, named: true, consts, rows: Object.keys(rows).length ? rows : own && !own.error ? own : null, rowsError: null });
      return false;
    });
    return out;
  }
  /* the sample a folder's checks and preview read: sample.json (places, a control's settings ...) with each box's own rows */
  const withRows = (sample, visuals) => (visuals.length ? Object.assign({}, sample || {}, { rows: Object.fromEntries(visuals.map(v => [v.spot, v.rows || {}])) }) : sample);

  function readOne(file) {
    const base = path.basename(file), typeDir = path.basename(path.dirname(file)), m = base.match(ONE), type = TYPE_OF_DIR[typeDir];
    const text = fs.readFileSync(file, 'utf8').split('\r\n').join('\n'), role = ROLE[type] || base;
    const h = readTop(topLines(text));
    h.type = type;
    let sample = null, sampleError = null;
    if (h.sample !== undefined) { try { sample = JSON.parse(h.sample); } catch (e) { sampleError = e.message; } delete h.sample; }
    const folder = `${m[1]}-${m[2]}`, names = [role];
    const visuals = /\.visual\.js$/.test(base) ? [visualFile('text', role, text, h.id)] : [];
    const kind = type === 'layout' ? 'text' : type;
    const oneName = ONE_FILE[type], one = oneName ? splitOneFile(text) : null;
    return { dir: path.dirname(file), folder, typeDir, rel: `items/${typeDir}/${base}`, folderRel: `items/${typeDir}/${base}`, itemRel: `items/${typeDir}/${base}`, file,
      h, md: null, kind, names, read: n => (n === role ? text : null), part: ext => (one ? one[ext] : null), oneFile: oneName || null, has: n => n === role,
      pathOf: n => (n === role ? file : null), single: true, ext: m[3], sample: withRows(sample, visuals), sampleError, visuals, places: parsePlaces(h.places), isPiece: true };
  }

  /* the folder on disk */
  function readPiece(dir) {
    const folder = path.basename(dir), typeDir = path.basename(path.dirname(dir));
    const names = fs.readdirSync(dir).sort();
    const read = n => (names.includes(n) ? fs.readFileSync(path.join(dir, n), 'utf8').split('\r\n').join('\n') : null);
    const md = read('item.md'), h = readMd(md);
    let sample = null, sampleError = null;
    if (names.includes('sample.json')) { try { sample = JSON.parse(read('sample.json')); } catch (e) { sampleError = e.message; } }
    const kind = h.type === 'layout' ? (names.includes('text.visual.js') ? 'text' : 'layout') : h.type;
    const visuals = h.type === 'slide' ? slideVisuals(read('slide.html'), sample)
      : names.filter(n => n.endsWith('.visual.js')).map(n => visualFile(n.replace(/\.visual\.js$/, ''), n, read(n), h.id));
    const oneName = ONE_FILE[h.type], one = oneName && names.includes(oneName) ? splitOneFile(read(oneName)) : null;
    /* part('html' | 'css' | 'js'): a control's or nav's markup, styles and behaviour, from its one file */
    const part = ext => (one ? one[ext] : null);
    return { dir, folder, typeDir, rel: `items/${typeDir}/${folder}`, folderRel: `items/${typeDir}/${folder}`, itemRel: `items/${typeDir}/${folder}/`, file: dir,
      h, md, kind, names, read, part, oneFile: oneName || null, has: n => names.includes(n), pathOf: n => (names.includes(n) ? path.join(dir, n) : null), single: false,
      sample: withRows(sample, visuals), sampleError, visuals, places: parsePlaces(h.places), isPiece: true };
  }
  let CACHE = null;
  function pieces(fresh) {
    if (CACHE && !fresh) return CACHE;
    const out = [];
    Object.values(DIRS).forEach(typeDir => {
      const d = path.join(LIB, 'items', typeDir);
      if (!fs.existsSync(d)) return;
      fs.readdirSync(d, { withFileTypes: true }).filter(e => FOLDER.test(e.name)).sort((a, b) => a.name.localeCompare(b.name)).forEach(e => {
        const p = path.join(d, e.name);
        if (e.isDirectory()) { if (fs.existsSync(path.join(p, 'item.md'))) out.push(readPiece(p)); }
        else if (ONE.test(e.name) && e.name.endsWith(EXT_OF(TYPE_OF_DIR[typeDir]))) out.push(readOne(p));
      });
    });
    return (CACHE = out);
  }
  const pieceOf = id => pieces().find(p => p.h.id === id) || null;
  const filesOf = p => (p.single ? [path.basename(p.itemRel)] : p.names.filter(n => !NOT_COPIED.includes(n)));

  /* a theme: tokens from theme.css, in the shape the library has always used: { css: { token: value }, series: [token names] } */
  function parseThemeCss(text) {
    const body = (String(text).replace(/\/\*[\s\S]*?\*\//g, '').match(/:root\s*\{([\s\S]*?)\}/) || [])[1] || '';
    const css = {}, series = [];
    body.split('\n').forEach(l => {
      const m = l.match(/^\s*(--[\w-]+)\s*:\s*(.+?)\s*;\s*$/);
      if (!m) return;
      const s = m[1].match(/^--series-(\d+)$/);
      if (s) { const v = m[2].match(/^var\((--[\w-]+)\)$/); series[+s[1] - 1] = v ? v[1] : m[2]; } else css[m[1]] = m[2];
    });
    return { css, series: series.filter(x => x !== undefined) };
  }
  const pieceTheme = id => { const p = pieceOf(id || I.DEFAULT_THEME); if (!p || p.kind !== 'theme') throw new Error(`no theme ${id}`); return parseThemeCss(p.read('theme.css')); };

  /* ---------- preview.html ---------- */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const FRAME = {
    kit: `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }
.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 32px; display: flex; flex-direction: column; gap: 14px; }
.chart { position: relative; flex: 1; min-height: 0; }
.source { display: none; }
.fit > p.basis { margin: 0; font-size: 13px; line-height: 1.4; color: var(--muted); }
.pv-beside { display: flex; flex-wrap: wrap; gap: 18px 28px; align-items: stretch; }
.pv-beside > .chart { flex: 2 1 380px; min-width: 0; min-height: 260px; }`,
    shell: `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }
.fit { width: 1280px; height: 720px; transform-origin: 0 0; box-sizing: border-box; display: flex; flex-direction: column; }
.fit > [data-shell] { flex: 1; min-height: 0; overflow: auto; }
.chart { position: relative; flex: 1; min-height: 0; }
.source { display: none; }`,
    nav: `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); color: var(--ink); font-family: var(--body-font); }
.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; overflow: auto; }
.pv-nav[data-nav-sits="side"] { display: grid; grid-template-columns: 232px minmax(0, 1fr); min-height: 100%; }
.pv-nav[data-nav-sits="side"] > .nv { align-self: stretch; }
.pv-sections { display: grid; align-content: start; gap: 16px; padding: 24px 32px; }
.source { display: none; }`,
    masthead: `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }
.fit { width: 1200px; height: 675px; transform-origin: 0 0; box-sizing: border-box; display: flex; flex-direction: column; }
.chart { position: relative; flex: 1; min-height: 0; }
.source { display: none; }`,
    slide: `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--paper); }
.fit { width: 1280px; height: 720px; transform-origin: 0 0; position: relative; overflow: hidden; background: var(--paper); }
.reveal .slides { position: absolute; inset: 0; }
.reveal .slides section { position: absolute; inset: 0; }`,
    theme: `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--paper); color: var(--ink); font-family: var(--body-font); }
.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 36px; display: flex; flex-direction: column; gap: 10px; }
.fit h2 { margin: 0; font: var(--heading-weight) 24px var(--heading-font); color: var(--navy); }
.fit p { margin: 0; font-size: 15px; color: var(--muted); }
.chart { position: relative; flex: 1; min-height: 0; }
.source { display: none; }
.sw { display: inline-flex; align-items: center; gap: 6px; margin: 0 14px 6px 0; font-size: 13px; color: var(--muted); }
.sw i { width: 22px; height: 22px; border: 1px solid var(--rule); display: inline-block; }`
  };
  FRAME['font-set'] = `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--paper); color: var(--ink); font-family: var(--body-font); }
.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 36px; display: flex; flex-direction: column; gap: 12px; }
.fit h2 { margin: 0; font: var(--heading-weight) 28px var(--heading-font); color: var(--navy); }
.fit .big { font: var(--heading-weight) 56px/1 var(--heading-font); color: var(--navy); }
.fit .lab { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.fit p { margin: 0; font-size: 16px; line-height: 1.45; }
.fit table { border-collapse: collapse; font-family: var(--mono-font); font-size: 15px; width: 360px; }
.fit th { font-family: var(--body-font); font-size: 12px; text-align: right; color: var(--muted); border-bottom: 1px solid var(--rule); padding: 4px 8px; }
.fit th:first-child, .fit td:first-child { text-align: left; }
.fit td { text-align: right; padding: 4px 8px; border-bottom: 1px solid var(--rule); }`;
  FRAME['card-frame'] = `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }
.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 32px; display: flex; align-items: flex-start; }
.fit .lib-card { width: 320px; }`;
  /* a slide effect (acts: slide, between slides; acts: part, a build) plays on a small stage that stands in for the deck engine:
     sections that are past, present or future, parts that become visible, the engine's base fade between slides */
  FRAME.effect = `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); color: var(--ink); font-family: var(--body-font); }
.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 32px; }
.fx-stage { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--paper); border: 1px solid var(--rule); border-radius: var(--radius); }
.fx-stage .slides { position: absolute; inset: 0; }
.fx-stage .slides > section { position: absolute; inset: 0; box-sizing: border-box; padding: 36px 44px; display: flex; flex-direction: column; gap: 18px;
  transition: transform .8s cubic-bezier(.26,.86,.44,.985), opacity .8s cubic-bezier(.26,.86,.44,.985), visibility .8s cubic-bezier(.26,.86,.44,.985); }
.fx-stage .slides > section.past, .fx-stage .slides > section.future { opacity: 0; visibility: hidden; }
.fx-stage .slides > section.present { opacity: 1; visibility: visible; }
.fx-stage.fx-still .slides > section, .fx-stage.fx-still .fragment { transition: none !important; }
.fx-stage h2 { margin: 0; font: var(--heading-weight) 28px var(--heading-font); color: var(--navy); }
.fx-stage p { margin: 0; font-size: 16px; line-height: 1.45; color: var(--muted); }
.fx-row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; flex: 1; min-height: 0; }
.fx-part { border-radius: var(--radius); background: var(--wash); border: 1px solid var(--rule); display: flex; align-items: flex-end; padding: 16px; font-size: 15px; color: var(--muted); }`;
  /* the stage's own player: Replay (and load, when motion may run) shows the effect again; otherwise the end state */
  const EFFECT_JS = `(function () {
  var stage = document.querySelector('.fx-stage'); if (!stage) return;
  var timers = [];
  function still(fn) { stage.classList.add('fx-still'); fn(); void stage.offsetWidth; stage.classList.remove('fx-still'); }
  function play(run) {
    timers.forEach(clearTimeout); timers = [];
    var s = stage.querySelectorAll('.slides > section'), parts = stage.querySelectorAll('.fragment');
    if (stage.getAttribute('data-acts') === 'slide') {
      if (!run) { still(function () { s[0].className = 'past'; s[1].className = 'present'; }); return; }
      still(function () { s[0].className = 'present'; s[1].className = 'future'; });
      timers.push(setTimeout(function () { s[0].className = 'past'; s[1].className = 'present'; }, 500));
      return;
    }
    if (!run) { still(function () { Array.prototype.forEach.call(parts, function (p) { p.classList.add('visible'); }); }); return; }
    still(function () { Array.prototype.forEach.call(parts, function (p) { p.classList.remove('visible'); }); });
    Array.prototype.forEach.call(parts, function (p, i) { timers.push(setTimeout(function () { p.classList.add('visible'); }, 600 + i * 900)); });
  }
  window.addEventListener('item:replay', function () { play(!window.ItemEngine || window.ItemEngine.motion()); });
})();`;
  /* the size a picture is taken at: the frame's .fit */
  const sizeOf = kind => (kind === 'slide' || kind === 'shell' ? '1280,720' : kind === 'masthead' ? '1200,675' : '960,540');

  const noNote = t => String(t || '').replace(/^<!--[^\n]*-->\n/, '');   // line 1 of a file is its copied-from note
  /* one box: the library visual's (or the item's own) script and the sample rows under its spot, as the runtime reads them */
  function boxHtml(p, v, o = {}) {
    const lib = v.own ? p.h : (() => { try { return I.get(v.id).h; } catch (e) { return {}; } })();
    const rows = ((p.sample || {}).rows || {})[v.spot] || {};
    const cls = lib.type === 'chart' ? ' class="chart"' : '';
    const tag = o.tag || 'div';
    return `<${tag}${cls}${v.own && p.kind === 'masthead' ? '' : ` data-spot="${v.spot}"`} data-item="${v.id || p.h.id}" data-visual>\n<script type="text/x-visual">\n${v.text.replace(/<\/script/gi, '<\\/script').replace(/\s+$/, '')}\n</script>\n<script type="application/json" data-rows>${JSON.stringify(rows)}</script>\n</${tag}>`;
  }
  const fillPlaces = (html, p, boxes) => html.replace(/\{\{([A-Za-z][\w-]*)\}\}/g, (m, n) => {
    if (boxes[n] !== undefined) return boxes[n];
    const v = ((p.sample || {}).places || {})[n];
    return v === undefined ? '' : v;
  });

  /* the markup the preview draws, from the folder's files and sample.json */
  function markupOf(p) {
    const v = n => p.visuals.find(x => x.spot === n);
    if (p.kind === 'text') {
      const note = v('text'), chart = v('chart');
      return chart ? `<div class="pv-beside">\n${boxHtml(p, chart)}\n${boxHtml(p, note)}\n</div>` : boxHtml(p, note);
    }
    if (p.kind === 'slide') {
      const tree = I.parse(noNote(p.read('slide.html')));
      I.walk(tree, n => {   /* a spot naming a library chart or table (data-item): that item's script on the slide's preview data */
        const spot = I.attr(n, 'data-spot');
        if (spot === null || I.attr(n, 'data-item') === null || n.tag === '#root') return;
        const vis = p.visuals.find(x => x.spot === spot);
        if (!vis || !vis.text) return false;
        const box = I.parse(boxHtml(p, vis, {})).children.find(c => typeof c === 'object');
        n.attrs = n.attrs.filter(([k]) => k !== 'data-visual-file' && k !== 'data-visual');
        n.attrs.push(['data-visual', null]);
        n.children = box.children;
        return false;
      });
      return I.serialize(tree);
    }
    const boxes = {};
    p.places.filter(x => x.box).forEach(x => { const vis = v(x.name); if (vis) boxes[x.name] = boxHtml(p, vis, { tag: vis.own && p.kind === 'masthead' ? 'span' : 'div' }); });
    if (p.kind === 'motion') {   // a motion shows on the library visual its sample.json names (on_item), with the motion applied: data-motion, set by the host from the page map in a project
      const s = p.sample || {};
      let it = null; try { it = I.get(s.on_item); } catch (e) { it = null; }
      const grab = re => ((it && it.text.match(re)) || [''])[0];
      const settings = JSON.stringify(s.settings || {}).replace(/'/g, '&#39;');
      return `<div data-item="${s.on_item}">
<div${it && it.h.type === 'chart' ? ' class="chart"' : ''} data-visual data-motion="${p.h.name}" data-motion-settings='${settings}'>
${grab(/<script type="text\/x-visual">[\s\S]*?<\/script>/)}
${grab(/<script type="application\/json" data-rows>[\s\S]*?<\/script>/)}
</div>
</div>`;
    }
    if (p.kind === 'effect') {   // a slide effect on the stage: two slides (acts: slide), or one slide whose two parts build (acts: part)
      const name = esc(p.h.name);
      if (/^slide\b/.test(p.h.acts || '')) return `<div class="reveal fx-stage" data-acts="slide" data-animate>\n<div class="slides">\n<section class="past">\n<h2>The slide before</h2>\n<p>Press Replay: the next slide arrives with this effect.</p>\n</section>\n<section class="present" data-transition="${name}">\n<h2>The next slide arrives</h2>\n<div class="fx-row"><div class="fx-part">Chart</div><div class="fx-part">Bullets</div></div>\n</section>\n</div>\n</div>`;
      return `<div class="reveal fx-stage" data-acts="part" data-animate>\n<div class="slides">\n<section class="present">\n<h2>Parts appear one click at a time</h2>\n<div class="fx-row">\n<div class="fx-part fragment custom" data-build="${name}" data-fragment-index="0">First part</div>\n<div class="fx-part fragment custom" data-build="${name}" data-fragment-index="1">Second part</div>\n</div>\n</section>\n</div>\n</div>`;
    }
    if (p.kind === 'nav') {   // the nav, and its sample sections beside or under it; the sample tabs reach it as window.__tabs, as a page's do
      const s = p.sample || {};
      return `<script>window.__tabs = ${JSON.stringify(s.tabs || [])};</script>\n<div class="pv-nav"${p.h.sits === 'side' ? ' data-nav-sits="side"' : ''}>\n${p.part('html') || ''}<main class="pv-sections">\n${s.sections || ''}\n</main>\n</div>`;
    }
    const file = { shell: 'frame.html', masthead: 'masthead.html', layout: 'layout.html' }[p.kind];
    if (p.kind === 'control') {   // one working instance as a host writes it: {{name}}, {{label}} and script[data-settings] from sample.json
      const s = p.sample || {}, settings = JSON.stringify(s.settings || {}).replace(/</g, '\\u003c');
      const one = (p.part('html') || '').replace(/\{\{name\}\}/g, 'pv-' + (p.h.kind || 'control')).replace(/\{\{label\}\}/g, s.label || '').trim()
        .replace(/(<\/[a-z]+>)$/, `<script type="application/json" data-settings>${settings}</script>$1`);
      return `<div class="lib-panel">\n${one}${s.target_html ? `\n${s.target_html}` : ''}\n</div>`;
    }
    return fillPlaces(noNote(p.read(file) || ''), p, boxes);
  }

  /* a theme's preview wears its paired font set (item.md "fonts: <FS id>"): that set's fonts.css, loaded after the theme's tokens */
  function pairLink(p) {
    if (p.kind !== 'theme' || !p.h.fonts) return '';
    const fsItem = pieceOf(p.h.fonts), f = fsItem && fsItem.pathOf('fonts.css');
    return f ? `<link rel="stylesheet" href="${fromPreviews(f)}">
` : '';
  }

  /* a file's path as a preview links it: written as if from a folder one below the library ("../items/..."); item.js pageAt rewrites
     those links for where the page is opened (gallery.html, or a temporary folder). No preview is written in the library. */
  const fromPreviews = f => path.relative(path.join(LIB, 'previews'), f).split(path.sep).join('/');

  function previewOf(p) {
    const up = '..', kind = p.kind, theme = kind === 'theme', own = f => fromPreviews(p.pathOf(f) || path.join(p.dir, f));   // previews/<id>-<name>.html: the library folder is one up
    const css = ({ shell: p.read('frame.css'), masthead: p.read('masthead.css'), control: p.part('css'), nav: p.part('css'), slide: p.read('slide.css'),
      layout: p.read('layout.css'), text: I.CORE.cssOf(p.read('text.visual.js')), 'card-frame': p.read('frame.css'), effect: p.read('effect.css') })[kind] || '';
    const js = ({ shell: p.read('frame.js'), control: p.part('js'), nav: p.part('js'), motion: p.read('motion.js'), layout: p.read('layout.js'), effect: EFFECT_JS })[kind] || '';
    const frame = FRAME[kind] ? FRAME[kind] : theme ? FRAME.theme : kind === 'slide' ? FRAME.slide : kind === 'shell' ? FRAME.shell : kind === 'masthead' ? FRAME.masthead : FRAME.kit;
    let body, after = "";
    if (theme) {
      const t = parseThemeCss(p.read('theme.css')), sw = Object.keys(t.css).filter(k => !/font|weight|radius/.test(k))
        .map(k => `<div class="sw"><i style="background: var(${k})"></i><span>${k}</span></div>`).join('\n');
      const option = { xAxis: { type: 'category', data: ['A', 'B', 'C', 'D', 'E', 'F'] }, yAxis: { type: 'value', show: false },
        series: t.series.map((s, i) => ({ type: 'bar', name: s, data: [3, 5, 4, 6, 5, 7].map(x => x + i) })) };
      body = `<h2>Theme ${p.h.name}: headings in the heading font</h2>\n<p>Body text in the body font. Swatches are the tokens; bars are the series order.</p>\n<div>${sw}</div>`;
      after = `\n<div class="chart" data-echart>\n<script type="application/json">\n${JSON.stringify(option)}\n</script>\n</div>`;   // outside the item's markers: the page's own bars, not the item
    } else if (kind === 'font-set') {
      body = `<h2>Heading font: ${esc(p.h.name)}</h2>
<div class="lab">Label in the body font</div>
<div class="big">1,284.6</div>
<p>Body sentence in the body font: costs rose 4.2% against plan, driven by the third quarter.</p>
<table>
<tr><th>Group</th><th>Paid</th><th>Rate</th></tr>
<tr><td>Group A</td><td>1,284.6</td><td>96.4%</td></tr>
<tr><td>Group B</td><td>987.1</td><td>101.2%</td></tr>
<tr><td>Group C</td><td>12.0</td><td>88.0%</td></tr>
</table>`;
    } else if (kind === 'card-frame') {
      body = `<div class="lib-card" data-card-frame="${esc(p.h.name)}">
<div class="lib-card-label">Paid claims</div>
<div class="lib-card-figure">1,284.6</div>
<div class="lib-card-delta">+4.2% vs plan</div>
<div class="lib-card-note">Note: what the figure is, against what.</div>
</div>`;
    } else body = markupOf(p);
    const inner = kind === 'slide' ? `<div class="slides">\n<!-- ITEM:START -->\n${body}\n<!-- ITEM:END -->\n</div>` : `<!-- ITEM:START -->\n${body}\n<!-- ITEM:END -->${after}`;
    return `<!doctype html>
<!-- ${p.h.id} ${p.h.name}: written by build-index.js from ${p.itemRel}. Never edit it, never copy it. -->
<html lang="en">
<head>
<meta charset="utf-8">
<title>${p.h.id} ${p.h.name}</title>
<link rel="stylesheet" href="${theme ? own('theme.css') : `${up}/support/tokens.css`}">
${theme && p.has('theme-fonts.css') ? `<link rel="stylesheet" href="${own('theme-fonts.css')}">\n` : ''}<link rel="stylesheet" href="${up}/support/kit.css">
${pairLink(p)}${kind === 'font-set' ? `<link rel="stylesheet" href="${own('fonts.css')}">\n` : ''}${kind === 'slide' ? `<link rel="stylesheet" href="${up}/support/deck.css">\n` : ''}${kind === 'motion' ? `<link rel="stylesheet" href="${up}/support/host.css">\n` : ''}<style id="frame">
${frame}
</style>
<style id="item-css">
${css.trim()}
</style>
${kind === 'effect' ? '' : `<script src="${ECHARTS}"></script>
`}</head>
<body${theme ? ' data-own-theme' : ''}${kind === 'card-frame' ? ' data-own-frame' : ''}${kind === 'font-set' ? ' data-own-fonts' : ''}>
<div class="fit${kind === 'slide' ? ' reveal' : ''}">
${inner}
</div>
${js ? `<script id="item-js">\n${js.trim()}\n</script>\n` : ''}<script src="${up}/support/item-engine.js"></script>
<script>document.addEventListener('item:layout', function () { if (window.ItemHost && window.ItemHost.resize) window.ItemHost.resize(); });</script>
</body>
</html>
`;
  }

  /* run each box of a folder item on its sample rows: [{ label, run }] */
  function runPiece(p, o = {}) {
    const vs = o.spot ? p.visuals.filter(v => v.spot === o.spot) : p.visuals;
    if (o.spot && !vs.length) throw new Error(`${p.h.id} has no box in spot "${o.spot}" (its boxes: ${p.visuals.map(v => v.spot).join(', ') || 'none'})`);
    return vs.map(v => {
      const rows = ((p.sample || {}).rows || {})[v.spot] || {};
      let note = '';
      try { note = v.own ? p.h.data || '' : I.get(v.id).h.data || ''; } catch (e) { note = ''; }
      return { label: `${p.h.id} ${v.spot}`, run: I.CORE.run(v.text, rows, I.themeTokens(o.theme), { note, words: I.sampleWords() }) };
    });
  }

  return { ROLE, ONE, topLines, readTop, bodyOf, dropExport, sampleOf, namedScript, pieces, pieceOf, readPiece, previewOf, markupOf, filesOf, runPiece, parseThemeCss, pieceTheme, sizeOf, readMd, parsePlaces, placesIn, splitOneFile, ONE_FILE, PIECE_DIRS: DIRS, PIECE_TYPES: TYPES, NOT_COPIED, boxHtml };
};
