// The dashboard's own pasted copies, read the way the page and the analysis server read them:
//   Src/Filters/<name>.filter.jsx   a filter: its header names its column (chart-scripts.md section 2's grammar)
//   page-map.json                   the page map: each filter's place, the title and masthead words, and the paths of the
//                                   theme, the frame and the masthead (Tools/pagemap.mjs)
//   <map "frame">  (Src/Shell/frame.html, .css, .js)   the shell's files, with {{masthead}} {{controls}} {{sections}} {{footer}}
//   <map "masthead"> (Src/Shell/masthead.html, .css)   the masthead's files, with {{title}} {{description}} ... {{period}}
//   <map "theme">  (Src/theme.css)  the theme: one :root block copied from the design library
// Analysis/Shared/tables.py reads the filter headers by the same rules.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './py.mjs';
import { PLACES, readMap } from './pagemap.mjs';

export const FILTER_DIR = (root = ROOT) => path.join(root, 'Src', 'Filters');
/** A file the page map names (theme, frame, masthead), as a path; the default when the map does not name it. */
export const mapFile = (key, fallback, root = ROOT) => path.join(root, String(readMap(root).map?.[key] || fallback));
export const FRAME_FILE = (root = ROOT) => mapFile('frame', 'Src/Shell/frame.html', root);
export const THEME_FILE = (root = ROOT) => mapFile('theme', 'Src/theme.css', root);
export const MASTHEAD_FILE = (root = ROOT) => mapFile('masthead', 'Src/Shell/masthead.html', root);
/** The file beside another with a new extension: frame.html -> frame.css, frame.js; masthead.html -> masthead.css. */
export const beside = (file, ext) => { const p = path.parse(file); return path.join(p.dir, `${p.name}${ext}`); };
export { PLACES };

/** Sets one `const <name> = <JSON>;` line of a header (value as JSON, the comment after it kept); a name the header
 *  lacks is added after its last const line. The one helper every tool uses to fill a header. */
export function setConst(src, name, value) {
  const re = new RegExp(`^(const\\s+${name}\\s*=\\s*)("(?:[^"\\\\]|\\\\.)*"|[^;]*)(;.*)$`, 'm');
  const json = JSON.stringify(value);
  if (re.test(src)) return src.replace(re, (all, a, b, c) => `${a}${json}${c}`);
  const lines = src.split('\n');
  let last = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^const\s+\w+\s*=/.test(lines[i])) last = i;
    else if (last >= 0 && lines[i].trim() !== '' && !lines[i].startsWith('//')) break;
  }
  lines.splice(last + 1, 0, `const ${name} = ${json};`);
  return lines.join('\n');
}

/** The import of the filter rules in a control copy, for where it sits: a filter file (./kinds.js) or a machinery copy
 *  in Src/Controls/Library (../../Filters/kinds.js). */
export function kindsImport(src, where) {
  const to = where === 'library' ? '../../Filters/kinds.js' : './kinds.js';
  return src.replace(/'(?:\.\/|\.\.\/\.\.\/Filters\/)kinds\.js'/g, `'${to}'`);
}

/** A header: every `const <name> = <JSON>;` line from the top (blank and // lines skipped) up to the first other line.
 *  -> { id (line 1's library id or "own"), consts: {name: value}, problems: [text] } */
export function readHeader(text) {
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/);
  const id = /^\/\/\s*([A-Z]{2}-\d\d)\b/.exec(lines[0] ?? '')?.[1] ?? (/^\/\/\s*own\b/.test(lines[0] ?? '') ? 'own' : null);
  const consts = {};
  const problems = [];
  for (const [i, raw] of lines.entries()) {
    const l = raw.trim();
    if (!l || l.startsWith('//')) continue;
    const m = /^const\s+([A-Za-z_]\w*)\s*=\s*(.*)$/.exec(l);
    if (!m || !/^["'[{\d\-n]/.test(m[2])) break;
    const rest = m[2];
    let value;
    let ok = false;
    for (let end = rest.length; end > 0 && !ok; end--) {   // the longest JSON prefix; then only ; and a comment may follow
      if (!/^\s*;?\s*(\/\/.*)?$/.test(rest.slice(end))) continue;
      try { value = JSON.parse(rest.slice(0, end)); ok = true; } catch { /* shorter */ }
    }
    if (!ok) { problems.push(`line ${i + 1}: const ${m[1]} is not one JSON value ("text", ["a", "b"], null)`); continue; }
    if (m[1] in consts) problems.push(`line ${i + 1}: const ${m[1]} is written twice`);
    consts[m[1]] = value;
  }
  return { id, consts, problems };
}

/** A filter file's header as the filter's spec: { column, label, type, control, ...the rest }. Its place is not in
 *  the header (page-map.json "filters"); a leftover `const place` comes back as headerPlace (npm run check warns). */
export function filterSpec(text) {
  const { id, consts, problems } = readHeader(text);
  const spec = {};
  for (const [k, v] of Object.entries(consts)) if (v !== null && k !== 'place' && k !== 'start') spec[k] = v;
  if (consts.start !== undefined && consts.start !== null) spec.default = consts.start;
  if (id && id !== 'own') spec.control = id;
  return { spec, headerPlace: consts.place ?? null, problems, id };
}

/** Every Src/Filters/<name>.filter.jsx: { name: { spec (with tab | section from its place), place (its line in
 *  page-map.json "filters", or null), headerPlace, problems, id, file } }, in name order. */
export function readFilters(root = ROOT) {
  const dir = FILTER_DIR(root);
  if (!fs.existsSync(dir)) return {};
  const places = readMap(root).map?.filters ?? {};
  const out = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.filter.jsx')).sort()) {
    const name = f.slice(0, -'.filter.jsx'.length);
    const one = filterSpec(fs.readFileSync(path.join(dir, f), 'utf8'));
    const place = typeof places[name] === 'string' ? places[name] : null;
    if (place?.startsWith('tab:')) one.spec.tab = place.slice(4);
    if (place?.startsWith('section:')) one.spec.section = place.slice(8);
    out[name] = { ...one, place, file: `Src/Filters/${f}` };
  }
  return out;
}

/** frame.html's text, or null. */
export const frameText = (root = ROOT) => (fs.existsSync(FRAME_FILE(root)) ? fs.readFileSync(FRAME_FILE(root), 'utf8') : null);
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
/** The text typed in one of the frame's spots ('title', 'description' ...), or ''. */
export function spotText(html, spot) {
  const m = new RegExp(`<(\\w+)[^>]*\\bdata-spot="${spot}"[^>]*>([\\s\\S]*?)<\\/\\1>`).exec(html ?? '');
  return m ? decode(m[2]) : '';
}
/** The dashboard's title: the page map's, else the frame's title spot, else the folder name. */
export const dashboardTitle = (root = ROOT) => String(readMap(root).map?.title ?? '').trim() || spotText(frameText(root), 'title') || path.basename(root);
/** The library id on line 1 of a copied file ("<!-- SH-01 readout, copied ..." or "/* TH-01 ..." or "// MH-04 ..."), or null. */
export const libraryId = (text) => /^\s*(?:<!--|\/\*|\/\/)\s*([A-Z]{2}-\d{2,})\b/.exec(String(text ?? ''))?.[1] ?? null;

/** Src/theme.css: { id (line 1's TH id), vars: {'--blue': '#..'}, series: ['--blue', ...] }, or null. */
export function readTheme(root = ROOT) {
  const f = THEME_FILE(root);
  if (!fs.existsSync(f)) return null;
  const text = fs.readFileSync(f, 'utf8');
  const id = /^\/\*\s*(TH-\d\d)\b/.exec(text)?.[1] ?? null;
  const block = /:root\s*\{([\s\S]*?)\}/.exec(text)?.[1] ?? '';
  const vars = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  // the chart series, in order: --series-1, --series-2 ... each a colour or var(--name)
  const series = Object.keys(vars).filter((k) => /^--series-\d+$/.test(k)).sort((a, b) => Number(a.slice(9)) - Number(b.slice(9)))
    .map((k) => /^var\((--[\w-]+)\)$/.exec(vars[k])?.[1] ?? vars[k]);
  if (!series.length && vars['--series']) series.push(...vars['--series'].split(' ').filter(Boolean));   // the old form: one --series line
  return { id, vars, series, text, oldSeries: !series.length ? false : !Object.keys(vars).some((k) => /^--series-\d+$/.test(k)) };
}
