// The page frame, one pasted file: Src/Shell/frame.html holds the shell's CSS and the masthead's, the shell's block
// with the masthead's block (its text typed in) in its masthead spot, and the shell's script. The masthead's period
// box is Src/Shell/masthead.visual.js (file "meta": one row from the data manifest: as_of and updated, ISO dates;
// as_of_date and updated_date, "Sep 30, 2026"; as_of_month, "Sep 2026").
//   npm run shell -- SH-02            swaps the shell, keeping the masthead block as it is
//   npm run masthead -- MH-02 [--col value=as_of_date]   swaps the masthead, keeping the text of every spot the two share
//   npm run controls [-- CL-05] [--refresh]   the chips (CL-01) and the slow-filter dropdown (CL-05) in
//                                     Src/Controls/Library/ (each filter is its own file: npm run new-filter)
// No id: lists the library's shells or mastheads. --library <folder> when the library is not found by itself.
// Used by setup.py and convert: node Tools/frame.mjs frame --shell SH-03 --masthead MH-04 [--title ..]
//   [--description ..] [--prepared-by ..] [--date ..] [--logo <img or svg markup>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from './py.mjs';
import { findLibrary, itemJs } from './library.mjs';
import { FRAME_FILE, frameText, readHeader } from './headers.mjs';
import { metaRow } from '../Src/Lib/dates.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHELL_DIR = path.join(ROOT, 'Src', 'Shell');
const CONTROL_DIR = path.join(ROOT, 'Src', 'Controls', 'Library');
const TEMPLATES = path.join(HERE, 'controls');
export const CONTROLS = ['CL-01', 'CL-02', 'CL-03', 'CL-05', 'CL-06', 'CL-07', 'CL-08', 'CL-09'];
export const FILTER_CONTROLS = ['CL-02', 'CL-03', 'CL-05', 'CL-06', 'CL-07', 'CL-08', 'CL-09'];
export const MACHINERY_CONTROLS = ['CL-01', 'CL-05'];   // the chips; the dropdown for slow filters and offline reports
export const SHELL_KINDS = ['readout', 'side-menu', 'tabs'];
export const PERIOD_VISUAL = 'masthead.visual.js';

// ---------- a small HTML reader: enough for library blocks (elements, text, comments; script and style kept raw)
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style']);

export function parseHtml(html) {
  const root = { tag: '#root', attrs: '', children: [] };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let at = 0;
  let m;
  while ((m = re.exec(html))) {
    const top = stack.at(-1);
    if (m.index > at) top.children.push({ text: html.slice(at, m.index) });
    at = re.lastIndex;
    if (m[0].startsWith('<!--')) { top.children.push({ text: m[0] }); continue; }
    if (m[1]) {
      const name = m[1].toLowerCase();
      const i = stack.map((n) => n.tag).lastIndexOf(name);
      if (i > 0) stack.length = i;
      continue;
    }
    const node = { tag: m[2].toLowerCase(), attrs: m[3] ?? '', children: [], self: Boolean(m[4]) };
    top.children.push(node);
    if (RAW.has(node.tag)) {
      const end = html.toLowerCase().indexOf(`</${node.tag}`, at);
      const stop = end < 0 ? html.length : end;
      node.children.push({ text: html.slice(at, stop) });
      at = re.lastIndex = end < 0 ? html.length : html.indexOf('>', end) + 1;
      continue;
    }
    if (!m[4] && !VOID.has(node.tag)) stack.push(node);
  }
  if (at < html.length) stack.at(-1).children.push({ text: html.slice(at) });
  return root;
}

export const attr = (n, name) => {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(n.attrs ?? '');
  return m ? (m[1] ?? m[2] ?? m[3]) : (new RegExp(`(?:^|\\s)${name}(?=\\s|$)`, 'i').test(n.attrs ?? '') ? '' : null);
};
const setAttr = (n, name, value) => {
  const re = new RegExp(`\\s${name}(\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+))?(?=\\s|$)`, 'i');
  const next = ` ${name}="${String(value).replace(/"/g, '&quot;')}"`;
  n.attrs = re.test(n.attrs) ? n.attrs.replace(re, next) : `${n.attrs}${next}`;
};
const classesOf = (n) => (attr(n, 'class') ?? '').split(/\s+/).filter(Boolean);
export function serialize(n) {
  if (n.text !== undefined) return n.text;
  const inner = n.children.map(serialize).join('');
  if (n.tag === '#root') return inner;
  if (n.tag === 'svg' || n.self) return n.children.length ? `<${n.tag}${n.attrs}>${inner}</${n.tag}>` : `<${n.tag}${n.attrs}${n.self ? '/' : ''}>${n.self ? '' : `</${n.tag}>`}`;
  return `<${n.tag}${n.attrs}>${VOID.has(n.tag) ? '' : `${inner}</${n.tag}>`}`;
}
export function walk(n, fn, parent = null) {
  if (fn(n, parent) === false) return;
  for (const c of n.children ?? []) walk(c, fn, n);
}
export function find(n, test) {
  let hit = null;
  walk(n, (x) => {
    if (hit) return false;
    if (x.tag && test(x)) { hit = x; return false; }
    return undefined;
  });
  return hit;
}
export function classesIn(n, skip = () => false) {
  const out = new Set();
  walk(n, (x) => {
    if (!x.tag) return undefined;
    if (x !== n && skip(x)) return false;
    classesOf(x).forEach((c) => out.add(c));
    return undefined;
  });
  return out;
}
const remove = (root, test) => walk(root, (x) => {
  if (x.children) x.children = x.children.filter((c) => !(c.tag && test(c)));
});

// ---------- CSS: keep the rules whose classes are all in the copy
function cssRules(css) {
  const out = [];
  let i = 0;
  const block = () => {
    let depth = 1;
    const start = i;
    while (i < css.length && depth) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      i++;
    }
    return css.slice(start, i - 1);
  };
  while (i < css.length) {
    while (i < css.length && /\s/.test(css[i])) i++;
    if (i >= css.length) break;
    const open = css.indexOf('{', i);
    if (open < 0) break;
    const head = css.slice(i, open).trim();
    i = open + 1;
    const body = block();
    if (head.startsWith('@media') || head.startsWith('@supports')) out.push({ media: head, rules: cssRules(body) });
    else out.push({ head, body: body.trim() });
  }
  return out;
}
export function keepCss(css, keep) {
  const ok = (sel) => [...sel.matchAll(/\.([A-Za-z_][\w-]*)/g)].every((m) => keep.has(m[1]));
  const one = (r) => {
    const sels = r.head.split(/,(?![^(]*\))/).map((x) => x.trim()).filter(ok);
    return sels.length ? `${sels.join(', ')} { ${r.body} }` : null;
  };
  return cssRules(css).map((r) => {
    if (!r.media) return one(r);
    const inner = r.rules.map(one).filter(Boolean);
    return inner.length ? `${r.media} {\n${inner.join('\n')}}` : null;
  }).filter(Boolean).join('\n');
}

const tl = (s) => `\`${String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const wrapperOf = (item) => {
  const tree = parseHtml(String(item.html));
  return find(tree, (n) => attr(n, 'data-item') !== null);
};

// ---------- the masthead block
const DEMO_IN_MASTHEAD = ['leadrow', 'lib-btnrow'];   // MH-01's lead card and chart, its sample buttons
/** The masthead item as { id, html (its wrapper, text typed), css, js, period (the box node's spot) }. */
function mastheadBlock(lib, id) {
  const item = itemJs(lib, [id, '--json'])[0];
  if (!item || item.type !== 'masthead') throw new Error(`${id} is not a masthead (mastheads: npm run masthead)`);
  const block = wrapperOf(item);
  if (!block || !find(block, (n) => attr(n, 'data-masthead') !== null)) throw new Error(`${id} has no data-masthead root`);
  remove(block, (n) => classesOf(n).some((c) => DEMO_IN_MASTHEAD.includes(c)));
  walk(block, (n) => { if (n.tag && classesOf(n).includes('lib-chips')) { n.children = []; n.attrs = `${n.attrs.replace(/\s+id="chips"/, '')} data-chips=""`; } });
  // the period box: the library's (item.js visuals), else the period spot made into one
  let box = find(block, (n) => attr(n, 'data-visual-file') !== null);
  const own = !box;
  if (!box) box = find(block, (n) => attr(n, 'data-spot') === 'period');
  if (box) {
    box.children = [];
    setAttr(box, 'data-item', item.id);
    setAttr(box, 'data-visual-file', PERIOD_VISUAL);
  }
  const keep = classesIn(block);
  keep.add('on-band');
  return { item, block, css: keepCss(item.css ?? '', keep), js: item.js ?? '', hasBox: Boolean(box), libraryBox: !own, visuals: item.visuals ?? null };
}

/** The period box's script: the library's (item.js script <id> --spot period), or 14.3's form when the library has none. */
function periodScript(lib, m, column) {
  const id = m.item.id;
  if (m.libraryBox && Array.isArray(m.visuals)) {
    const spot = m.visuals.find((v) => v.spot === 'period')?.spot ?? m.visuals[0]?.spot ?? 'period';
    const rows = path.join(os.tmpdir(), `dashboard-meta-${process.pid}.json`);
    fs.writeFileSync(rows, JSON.stringify([metaRow('2026-06-30', '2026-07-01')]));
    try {
      const r = itemJs(lib, ['script', id, '--spot', spot, '--file', 'meta', '--data', rows, '--col', `value=${column}`, ...(/^(as_of|updated)$/.test(column) ? ['--format', 'value=month'] : /^(as_of|updated)_(date|month)$/.test(column) ? ['--format', 'value=text'] : []), '--json']);
      return { script: r.script, manual: r.manual ?? [], info: r.info ?? [], notes: r.notes ?? [] };
    } finally {
      fs.rmSync(rows, { force: true });
    }
  }
  return {
    script: `// ${id} ${m.item.name}, copied from the design library. Edit freely.
// data: value (text, figure)
const file   = "meta";
const value  = ${JSON.stringify(column)};
const format = ${JSON.stringify(/^(as_of|updated)$/.test(column) ? 'month' : 'text')};

export default (rows, h) => h.html\`Data through \${h.format(h.first(rows, value), format)}\`;
`,
    manual: [], info: [], notes: [`${id} has no period box in the library yet, so its period spot was made one (${PERIOD_VISUAL}, the contract's form)`],
  };
}

// ---------- the shell block
function shellBlock(lib, id) {
  const item = itemJs(lib, [id, '--json'])[0];
  if (!item || item.type !== 'shell') throw new Error(`${id} is not a shell (shells: npm run shell)`);
  const block = wrapperOf(item);
  const root = block && find(block, (n) => attr(n, 'data-shell') !== null);
  const kind = root ? attr(root, 'data-shell') : null;
  if (!SHELL_KINDS.includes(kind)) throw new Error(`${id} is a "${kind}" shell; a dashboard can use ${SHELL_KINDS.join(', ')}`);
  const keep = classesIn(block, (n) => attr(n, 'data-spot') === 'masthead' || n.tag === 'section');
  keep.add('on-band');
  const css = keepCss(item.css ?? '', keep);
  for (const spot of ['sections', 'footer']) { const n = find(block, (x) => attr(x, 'data-spot') === spot); if (n) n.children = []; }
  walk(block, (n) => { if (n.tag && attr(n, 'role') === 'tablist') n.children = []; });   // the script builds the tabs
  return { item, block, kind, css, js: item.js ?? '' };
}

// ---------- frame.html: written and read back
/** The parts of frame.html: { styles: {id: css}, scripts: {id: js}, markup } */
export function frameParts(html) {
  const styles = {};
  const scripts = {};
  let markup = String(html ?? '').replace(/^\s*<!--[\s\S]*?-->\s*/, '');
  markup = markup.replace(/<style(?:\s+data-css="([^"]*)")?[^>]*>([\s\S]*?)<\/style>\s*/g, (all, id, css) => { styles[id ?? `s${Object.keys(styles).length}`] = css.trim(); return ''; });
  markup = markup.replace(/<script(?:\s+data-js="([^"]*)")?[^>]*>([\s\S]*?)<\/script>\s*/g, (all, id, js) => { scripts[id ?? `j${Object.keys(scripts).length}`] = js.trim(); return ''; });
  return { styles, scripts, markup: markup.trim() };
}

function writeFrame(shell, mast, shellId, mastId) {
  const kind = attr(find(shell.block, (n) => attr(n, 'data-shell') !== null), 'data-shell');
  const html = `<!-- The page frame: ${shellId} ${kind} with ${mastId}, copied from the design library. Edit freely.
     The masthead's words are typed in its spots; a spot left empty closes up. Its period box is masthead.visual.js.
     The page puts the filters under the masthead, each tab's sections in the sections spot and the source line in
     the footer, then runs the script below. npm run shell -- <SH id> swaps the shell; npm run masthead -- <MH id> the masthead. -->
<style data-css="${shellId}">
${shell.css}
</style>
<style data-css="${mastId}">
${mast.css}
</style>
${serialize(shell.block).trim()}
<script data-js="${mastId}">
${mast.js.trim()}
</script>
<script data-js="${shellId}">
${shell.js.trim()}
</script>
`;
  fs.mkdirSync(SHELL_DIR, { recursive: true });
  const file = FRAME_FILE();
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') !== html) {
    fs.copyFileSync(file, path.join(SHELL_DIR, 'frame.html.old.txt'));
  }
  fs.writeFileSync(file, html.replace(/\n{3,}/g, '\n\n'));
}

/** Puts the masthead block into the shell's masthead spot. */
function seat(shell, mastBlock) {
  const spot = find(shell.block, (n) => attr(n, 'data-spot') === 'masthead');
  if (!spot) throw new Error(`${shell.item.id} has no masthead spot`);
  spot.children = [{ text: '\n' }, mastBlock, { text: '\n' }];
}

/** Typed text for spots: { title: 'Claims watch', ... } (text, escaped) or { logo: '<img ...>' } (markup). */
function typeSpots(block, values) {
  for (const [spot, v] of Object.entries(values)) {
    if (v === undefined || v === null) continue;
    const n = find(block, (x) => attr(x, 'data-spot') === spot);
    if (!n || attr(n, 'data-visual-file') !== null) continue;
    n.children = [{ text: spot === 'logo' ? String(v) : esc(v) }];
  }
}

/** The masthead block in the current frame, and its spots' inner HTML. */
function currentMasthead() {
  const text = frameText();
  if (!text) return null;
  const tree = parseHtml(frameParts(text).markup);
  const spot = find(tree, (n) => attr(n, 'data-spot') === 'masthead');
  const block = spot && find(spot, (n) => attr(n, 'data-item') !== null && /^MH-/.test(attr(n, 'data-item')));
  if (!block) return null;
  const spots = {};
  walk(block, (n) => { if (n.tag && attr(n, 'data-spot') !== null && attr(n, 'data-visual-file') === null) spots[attr(n, 'data-spot')] = n.children.map(serialize).join(''); });
  const parts = frameParts(text);
  const id = attr(block, 'data-item');
  return { id, block, spots, css: parts.styles[id] ?? '', js: parts.scripts[id] ?? '' };
}

function writePeriod(lib, m, column) {
  const r = periodScript(lib, m, column);
  fs.writeFileSync(path.join(SHELL_DIR, PERIOD_VISUAL), r.script);
  return r;
}
const periodColumn = () => {
  const f = path.join(SHELL_DIR, PERIOD_VISUAL);
  return fs.existsSync(f) ? readHeader(fs.readFileSync(f, 'utf8')).consts.value ?? 'as_of_month' : 'as_of_month';
};
const colArg = (argv) => /^value=(.+)$/.exec(argv[argv.indexOf('--col') + 1] ?? '')?.[1] ?? null;
const report = (r) => {
  for (const m of r.manual) console.log(`MANUAL: Src/Shell/${PERIOD_VISUAL}: ${m}`);
  for (const i of r.info) console.log(`info: ${i}`);
  for (const n of r.notes) console.log(`note: ${n}`);
};

/** A whole new frame (setup, convert). values: typed spot text. */
export function makeFrame(lib, shellId, mastId, values = {}, column = 'as_of_month') {
  const shell = shellBlock(lib, shellId);
  const mast = mastheadBlock(lib, mastId);
  typeSpots(mast.block, values);
  seat(shell, mast.block);
  writeFrame(shell, mast, shell.item.id, mast.item.id);
  const r = mast.hasBox ? writePeriod(lib, mast, column) : { manual: [], info: [], notes: [`${mastId} has no period spot, so no period box`] };
  return { shell: shell.item.id, kind: shell.kind, masthead: mast.item.id, period: r };
}

// ---------- a control copy: a filter's own file (Src/Filters/<name>.filter.jsx), or a machinery copy
export function controlCopy(lib, id, { filter = false } = {}) {
  const template = path.join(TEMPLATES, `${id}.jsx`);
  if (!fs.existsSync(template)) throw new Error(`no control template for ${id} (a dashboard draws ${CONTROLS.join(', ')})`);
  const item = itemJs(lib, [id, '--json'])[0];
  if (!item || item.type !== 'control') throw new Error(`${id} is not a control in the library`);
  const block = wrapperOf(item) ?? parseHtml(String(item.html));
  const keep = new Set(['on-band']);
  walk(block, (n) => { if (n.tag && attr(n, 'data-control') !== null) classesIn(n).forEach((c) => keep.add(c)); });
  const css = keepCss(item.css ?? '', keep);
  let src = fs.readFileSync(template, 'utf8');
  if (!src.includes('/* LIBRARY-CSS */ ``')) throw new Error(`Tools/controls/${id}.jsx has no /* LIBRARY-CSS */ place for the CSS`);
  src = src.replace('/* LIBRARY-CSS */ ``', tl(css));
  if (filter) return src;
  // a machinery copy (Src/Controls/Library): no filter header; it imports the filter rules from Src/Filters
  const lines = src.split('\n');
  const body = lines.findIndex((l, i) => i > 0 && !/^const \w+\s*=/.test(l) && !/^\/\/ [A-Z]{2}-\d\d /.test(l));
  return [`// ${id} ${item.name}, copied from the design library: the page's own use (the chips, the slow filters).`, ...lines.slice(body)].join('\n').replace(/'\.\/kinds\.js'/g, "'../../Filters/kinds.js'");
}

function list(lib, file) {
  const f = path.join(lib, 'support', 'index', file);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter((l) => /^- [A-Z]{2}-\d\d/.test(l)).map((l) => l.split(' | ').slice(0, 3).join(' | ')).join('\n') : '';
}
const opt = (argv, k) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };

async function main() {
  const argv = process.argv.slice(2);
  const what = argv[0];
  const lib = findLibrary(opt(argv, 'library'));
  const ids = argv.slice(1).filter((a, i, all) => /^[A-Za-z]{2}-\d\d$/.test(a) && !['--library', '--shell', '--masthead'].includes(all[i - 1])).map((a) => a.toUpperCase());
  if (what === 'frame') {
    const values = { title: opt(argv, 'title'), description: opt(argv, 'description'), 'prepared-by': opt(argv, 'prepared-by'), date: opt(argv, 'date'), logo: opt(argv, 'logo') };
    const r = makeFrame(lib, (opt(argv, 'shell') ?? 'SH-03').toUpperCase(), (opt(argv, 'masthead') ?? 'MH-04').toUpperCase(), values, colArg(argv) ?? 'as_of_month');
    console.log(`frame: ${r.shell} ${r.kind} with ${r.masthead} (Src/Shell/frame.html, period box Src/Shell/${PERIOD_VISUAL})`);
    report(r.period);
    return 0;
  }
  if (what === 'masthead' || what === 'shell') {
    const want = what === 'masthead' ? 'MH' : 'SH';
    if (!ids.length) {
      console.log(list(lib, `${what}s.md`) || `Give an id, e.g. npm run ${what} -- ${want}-0${what === 'masthead' ? 4 : 3}`);
      return argv.length > 1 ? 1 : 0;
    }
    const id = ids[0];
    if (!id.startsWith(want)) {
      console.log(`${what}: ${id} is not a ${what} id (${want}-..); nothing changed`);
      return 1;
    }
    const cur = currentMasthead();
    const curShell = /data-item="(SH-\d\d)"/.exec(frameText() ?? '')?.[1] ?? 'SH-03';
    if (what === 'shell') {
      const shell = shellBlock(lib, id);
      if (!cur) {   // no frame yet: the default masthead with it
        const r = makeFrame(lib, id, 'MH-04');
        console.log(`shell: ${r.shell} ${r.kind} (Src/Shell/frame.html, with MH-04: there was no frame)`);
        report(r.period);
        return 0;
      }
      seat(shell, cur.block);
      writeFrame(shell, { css: cur.css, js: cur.js }, shell.item.id, cur.id);
      console.log(`shell: ${id} ${shell.kind} (Src/Shell/frame.html), the masthead block kept. A running npm run dev shows it on reload.`);
      return 0;
    }
    const mast = mastheadBlock(lib, id);
    if (cur) {   // the typed text of every spot the two share (as markup, kept as it was)
      for (const [spot, inner] of Object.entries(cur.spots)) {
        const n = find(mast.block, (x) => attr(x, 'data-spot') === spot);
        if (n && attr(n, 'data-visual-file') === null) n.children = [{ text: inner }];
      }
    }
    const shell = shellBlock(lib, curShell);
    seat(shell, mast.block);
    writeFrame(shell, mast, shell.item.id, mast.item.id);
    const r = mast.hasBox ? writePeriod(lib, mast, colArg(argv) ?? periodColumn()) : { manual: [], info: [], notes: [`${id} has no period spot, so no period box`] };
    console.log(`masthead: ${id} ${mast.item.name} (Src/Shell/frame.html${mast.hasBox ? `, period box Src/Shell/${PERIOD_VISUAL}` : ''})${cur ? ', the typed text of the spots both share kept' : ''}. Type its words in its spots in frame.html.`);
    report(r);
    return 0;
  }
  if (what === 'controls') {
    const refresh = argv.includes('--refresh');
    const want = ids.length ? ids : MACHINERY_CONTROLS;
    const bad = want.filter((i) => !CONTROLS.includes(i));
    if (bad.length) {
      console.log(`controls: ${bad.join(', ')} cannot be drawn by a dashboard (it draws ${CONTROLS.join(', ')}); nothing changed`);
      return 1;
    }
    const done = [];
    for (const id of want) {
      const file = path.join(CONTROL_DIR, `${id}.jsx`);
      if (fs.existsSync(file) && !refresh) continue;
      fs.mkdirSync(CONTROL_DIR, { recursive: true });
      fs.writeFileSync(file, controlCopy(lib, id));
      done.push(id);
    }
    console.log(done.length ? `controls: copied ${done.join(', ')} to Src/Controls/Library/ (a filter is its own file: npm run new-filter)` : 'controls: already copied (--refresh copies them again)');
    return 0;
  }
  console.log('Use npm run shell -- <SH id>, npm run masthead -- <MH id> or npm run controls');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main();
  } catch (e) {
    console.log(`frame: ${e.message}; nothing changed`);
    process.exitCode = 1;
  }
}
