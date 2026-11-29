// The page's frame, copied from the design library by id, like a section copies an item:
//   npm run masthead -- MH-02   the page top (Src/Shell/masthead.jsx); its fields come from dashboard.config.json
//   npm run shell -- SH-02      the page skeleton (Src/Shell/shell.jsx): SH-01 readout, SH-02 side menu, SH-03 tabs
//   npm run controls [-- CL-06] [--refresh]   the filter controls (Src/Controls/Library/<id>.jsx), every one missing
//                                             (or the ids given); --refresh copies them again over the old copies
// No id: lists the library's mastheads or shells. --library <folder> when the library is not found by itself.
// A copy is the library item's block and its own CSS; the parts that are the item's demonstration (sample sections, a
// sample chart, buttons) are left out. A copy is the dashboard's own: edit it freely. A new masthead or shell replaces
// the old copy; an old copy that was edited is kept beside it as <file>.edited-<id>.jsx (nothing reads it).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, readJsonFile } from './py.mjs';
import { findLibrary, itemJs } from './library.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHELL_DIR = path.join(ROOT, 'Src', 'Shell');
const CONTROL_DIR = path.join(ROOT, 'Src', 'Controls', 'Library');
const TEMPLATES = path.join(HERE, 'controls');
export const CONTROLS = ['CL-01', 'CL-02', 'CL-03', 'CL-05', 'CL-06', 'CL-07', 'CL-08', 'CL-09'];
export const SHELL_KINDS = ['readout', 'side-menu', 'tabs'];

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
    if (m[0].startsWith('<!--')) continue;
    if (m[1]) {   // a closing tag: close up to its opener
      const name = m[1].toLowerCase();
      const i = stack.map((n) => n.tag).lastIndexOf(name);
      if (i > 0) stack.length = i;
      continue;
    }
    const node = { tag: m[2].toLowerCase(), attrs: m[3] ?? '', children: [] };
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
const classesOf = (n) => (attr(n, 'class') ?? '').split(/\s+/).filter(Boolean);
export function serialize(n) {
  if (n.text !== undefined) return n.text;
  const inner = n.children.map(serialize).join('');
  if (n.tag === '#root') return inner;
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
/** The CSS's rules ({ head, body } or { media, rules }), top level only (library CSS has no deeper nesting). */
function cssRules(css) {
  const out = [];
  let i = 0;
  const skipSpace = () => { while (i < css.length && /\s/.test(css[i])) i++; };
  const block = () => {   // from just after "{" to the matching "}"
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
    skipSpace();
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

// ---------- writing a copy
const tl = (s) => `\`${String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``;
const blockOf = (item) => {
  const tree = parseHtml(String(item.html));
  return find(tree, (n) => attr(n, 'data-item') !== null) ?? tree;
};
function saveConfig(key, value) {
  const file = path.join(ROOT, 'dashboard.config.json');
  const cfg = readJsonFile(file);
  if (cfg[key] === value) return;
  cfg[key] = value;
  fs.writeFileSync(file, `${JSON.stringify(cfg, null, 2)}\n`);
}
/** Writes file; an old copy that is not what the tool wrote is kept as <name>.edited-<old id>.jsx. */
function replace(file, text) {
  if (fs.existsSync(file)) {
    const old = fs.readFileSync(file, 'utf8');
    const stamp = /@frame ([0-9a-f]+)/.exec(old)?.[1];
    const body = old.replace(/^.*@frame [0-9a-f]+.*\n/m, '');
    if (old !== text && stamp !== hash(body)) {
      const oldId = /export const use = '([A-Z]{2}-\d\d)'/.exec(old)?.[1] ?? 'old';
      const keep = file.replace(/\.jsx$/, `.edited-${oldId}.jsx`);
      fs.writeFileSync(keep, old);
      console.log(`  the old copy had been edited: kept as ${path.relative(ROOT, keep).split(path.sep).join('/')} (nothing reads it)`);
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h.toString(16);
}
const stamped = (head, body) => `${head}\n// @frame ${hash(`${head}\n${body}`)} (written by Tools/frame.mjs; an edited copy no longer matches this, and a swap keeps it)\n${body}`;

// ---------- the masthead
const DEMO_IN_MASTHEAD = ['leadrow', 'lib-btnrow'];   // MH-01's lead card and chart, its sample buttons
export function mastheadCopy(lib, id) {
  const item = itemJs(lib, [id, '--json'])[0];
  if (!item || item.type !== 'masthead') throw new Error(`${id} is not a masthead (mastheads: npm run masthead)`);
  const block = blockOf(item);
  remove(block, (n) => classesOf(n).some((c) => DEMO_IN_MASTHEAD.includes(c)));
  const root = find(block, (n) => attr(n, 'data-masthead') !== null);
  if (!root) throw new Error(`${id} has no data-masthead root`);
  // the chips: emptied; the page fills them with the filters in force (CL-01)
  walk(block, (n) => { if (n.tag && classesOf(n).includes('lib-chips')) { n.children = []; n.attrs = n.attrs.replace(/\s+id="chips"/, '') + ' data-chips=""'; } });
  walk(block, (n) => { if (n.tag && attr(n, 'data-spot') !== null && attr(n, 'data-spot') !== 'logo') n.children = []; });
  const spots = [];
  walk(block, (n) => { if (n.tag && attr(n, 'data-spot') !== null) spots.push(attr(n, 'data-spot')); });
  const keep = classesIn(block);
  keep.add('on-band');
  const css = keepCss(item.css ?? '', keep);
  const html = block.children.map(serialize).join('').trim();
  const body = `export const use = '${item.id}';
export const kind = '${attr(root, 'data-masthead')}';
// the spots the page fills from dashboard.config.json: ${spots.join(', ')}
export const html = ${tl(html)};
export const css = ${tl(css)};
`;
  return stamped(`// The page top: ${item.id} ${item.name}, copied from the design library (npm run masthead -- <MH id> swaps it).
// Its spots are filled from dashboard.config.json (title, description, preparedBy, date, period, logo); a spot left
// empty closes up. Change anything in this file: the markup in html, the looks in css.`, body);
}

// ---------- the shell
export function shellCopy(lib, id) {
  const item = itemJs(lib, [id, '--json'])[0];
  if (!item || item.type !== 'shell') throw new Error(`${id} is not a shell (shells: npm run shell)`);
  const block = blockOf(item);
  const root = find(block, (n) => attr(n, 'data-shell') !== null);
  const kind = root ? attr(root, 'data-shell') : null;
  if (!SHELL_KINDS.includes(kind)) throw new Error(`${id} is a "${kind}" shell; a dashboard can draw ${SHELL_KINDS.join(', ')}`);
  // the shell's own parts: everything but the sample masthead and the sample sections
  const keep = classesIn(block, (n) => attr(n, 'data-spot') === 'masthead' || n.tag === 'section');
  keep.add('on-band');
  const css = keepCss(item.css ?? '', keep);
  const body = `export const use = '${item.id}';
export const kind = '${kind}';
export const css = ${tl(css)};
`;
  return stamped(`// The page skeleton: ${item.id} ${item.name}, copied from the design library (npm run shell -- <SH id> swaps it).
// Src/Components/Shell.jsx draws this kind (${kind}) with the library's markup and these styles, and React drives the
// navigation. Change anything in this file.`, body);
}

// ---------- a control
export function controlCopy(lib, id) {
  const template = path.join(TEMPLATES, `${id}.jsx`);
  if (!fs.existsSync(template)) throw new Error(`no control template for ${id} (a dashboard draws ${CONTROLS.join(', ')})`);
  const item = itemJs(lib, [id, '--json'])[0];
  if (!item || item.type !== 'control') throw new Error(`${id} is not a control in the library`);
  const block = blockOf(item);
  const keep = new Set(['on-band']);
  walk(block, (n) => { if (n.tag && attr(n, 'data-control') !== null) classesIn(n).forEach((c) => keep.add(c)); });
  const css = keepCss(item.css ?? '', keep);
  const src = fs.readFileSync(template, 'utf8');
  if (!src.includes('/* LIBRARY-CSS */ ``')) throw new Error(`Tools/controls/${id}.jsx has no /* LIBRARY-CSS */ place for the CSS`);
  return src.replace('/* LIBRARY-CSS */ ``', tl(css));
}

// ---------- the commands
function list(lib, file) {
  const f = path.join(lib, 'support', 'index', file);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter((l) => /^- [A-Z]{2}-\d\d/.test(l)).map((l) => l.split(' | ').slice(0, 3).join(' | ')).join('\n') : '';
}

async function main() {
  const argv = process.argv.slice(2);
  const what = argv[0];
  const at = argv.indexOf('--library');
  const lib = findLibrary(at >= 0 ? argv[at + 1] : null);
  const ids = argv.slice(1).filter((a, i, all) => /^[A-Za-z]{2}-\d\d$/.test(a) && all[i - 1] !== '--library').map((a) => a.toUpperCase());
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
    const text = what === 'masthead' ? mastheadCopy(lib, id) : shellCopy(lib, id);
    replace(path.join(SHELL_DIR, `${what}.jsx`), text);
    saveConfig(what, id);
    const kind = /export const kind = '([^']+)'/.exec(text)[1];
    console.log(`${what}: ${id} ${kind} (Src/Shell/${what}.jsx), now the dashboard's ${what}. A running npm run dev shows it at once.`);
    if (what === 'masthead') console.log('  its fields: title, description, preparedBy, date, period, logo in dashboard.config.json ({asOf}, {asOfMonth}, {updated}, {today} follow the data)');
    return 0;
  }
  if (what === 'controls') {
    const refresh = argv.includes('--refresh');
    const want = ids.length ? ids : CONTROLS;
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
    console.log(done.length ? `controls: copied ${done.join(', ')} to Src/Controls/Library/` : 'controls: every control already has a copy (--refresh copies them again)');
    return 0;
  }
  console.log('Use npm run masthead -- <MH id>, npm run shell -- <SH id> or npm run controls');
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
