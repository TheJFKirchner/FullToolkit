// The dashboard's own pasted copies, read the way the page and the analysis server read them:
//   Src/Filters/<name>.filter.jsx   a filter: its header names its column (chart-scripts.md section 2's grammar)
//   Src/Shell/frame.html            the page frame: shell, masthead (its text typed in), the shell's script
//   Src/theme.css                   the theme: a :root block pasted from the design library
// Analysis/Shared/tables.py reads the filter headers by the same rules.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './py.mjs';

export const FILTER_DIR = (root = ROOT) => path.join(root, 'Src', 'Filters');
export const FRAME_FILE = (root = ROOT) => path.join(root, 'Src', 'Shell', 'frame.html');
export const THEME_FILE = (root = ROOT) => path.join(root, 'Src', 'theme.css');
export const PLACES = /^(dashboard|tab:[a-z][a-z0-9_-]*|section:s\d+_[a-z0-9_]+)$/;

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

/** A filter file's header as the filter's spec: { column, label, type, control, tab | section, ...the rest }. */
export function filterSpec(text) {
  const { id, consts, problems } = readHeader(text);
  const spec = {};
  for (const [k, v] of Object.entries(consts)) if (v !== null && k !== 'place' && k !== 'start') spec[k] = v;
  if (consts.start !== undefined && consts.start !== null) spec.default = consts.start;
  const place = consts.place ?? 'dashboard';
  if (typeof place === 'string' && place.startsWith('tab:')) spec.tab = place.slice(4);
  if (typeof place === 'string' && place.startsWith('section:')) spec.section = place.slice(8);
  if (id && id !== 'own') spec.control = id;
  return { spec, place, problems, id };
}

/** Every Src/Filters/<name>.filter.jsx: { name: { spec, place, problems, id, file } }, in name order. */
export function readFilters(root = ROOT) {
  const dir = FILTER_DIR(root);
  if (!fs.existsSync(dir)) return {};
  const out = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.filter.jsx')).sort()) {
    out[f.slice(0, -'.filter.jsx'.length)] = { ...filterSpec(fs.readFileSync(path.join(dir, f), 'utf8')), file: `Src/Filters/${f}` };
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
/** The dashboard's title: the frame's title spot, else the folder name. */
export const dashboardTitle = (root = ROOT) => spotText(frameText(root), 'title') || path.basename(root);
/** The library ids the frame holds: { shell, masthead }. */
export function frameIds(html) {
  return {
    shell: /data-item="(SH-\d\d)"/.exec(html ?? '')?.[1] ?? null,
    masthead: /data-item="(MH-\d\d)"/.exec(html ?? '')?.[1] ?? null,
  };
}

/** Src/theme.css: { id (line 1's TH id), vars: {'--blue': '#..'}, series: ['--blue', ...] }, or null. */
export function readTheme(root = ROOT) {
  const f = THEME_FILE(root);
  if (!fs.existsSync(f)) return null;
  const text = fs.readFileSync(f, 'utf8');
  const id = /^\/\*\s*(TH-\d\d)\b/.exec(text)?.[1] ?? null;
  const block = /:root\s*\{([\s\S]*?)\}/.exec(text)?.[1] ?? '';
  const vars = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return { id, vars, series: String(vars['--series'] ?? '').split(/\s+/).filter(Boolean), text };
}

/** `item.js theme <id>` output (`<style id="tokens">:root {...}</style>`) as theme.css text. */
export function themeCss(printed, id, name, fonts = '') {
  const block = String(printed).replace(/^\s*<style[^>]*>\s*/, '').replace(/\s*<\/style>\s*$/, '').trim();
  return `/* ${id} ${name ?? ''}, copied from the design library. Edit freely. */\n${block}\n${fonts ? `\n${fonts.trim()}\n` : ''}`.replace(/ ,/, ',');
}
