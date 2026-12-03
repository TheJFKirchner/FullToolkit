// The page map (page-map.json): read, write and edit it; shared by every tool that needs tabs, order or filter places.
// Reads page-map.json at the dashboard root; writes it only through writeMap() (new-section, new-filter, convert).
// Not run on its own.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './py.mjs';
import { flatIds } from '../Src/Lib/rows.js';

export { flatIds };   // a tab's "sections" with rows opened and ":N" taken off (Src/Lib/rows.js)

export const MAP_FILE = (root = ROOT) => path.join(root, 'page-map.json');
export const PLACES = /^(dashboard|tab:[a-z][a-z0-9_-]*|section:s\d+_[a-z0-9_]+)$/;
export const NO_MAP = 'page-map.json not found: npm run convert writes it from the old Src/Sections/index.js, each section\'s meta tab and each filter\'s place';

/** { map, error }: the parsed page map, or null with the reason (missing, not JSON, not an object). */
export function readMap(root = ROOT) {
  const file = MAP_FILE(root);
  if (!fs.existsSync(file)) return { map: null, error: NO_MAP };
  try {
    const map = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
    if (!map || typeof map !== 'object' || Array.isArray(map)) return { map: null, error: 'page-map.json must be one JSON object' };
    return { map, error: null };
  } catch (e) {
    return { map: null, error: `page-map.json is not valid JSON: ${e.message}` };
  }
}

/** The map or a thrown error naming what is wrong (for a tool that cannot go on without it). */
export function needMap(root = ROOT) {
  const { map, error } = readMap(root);
  if (!map) throw new Error(error);
  return map;
}

/** The tabs: [{ id, label, sections: [ids] }], [] when there is no usable map. */
export const mapTabs = (root = ROOT) => (Array.isArray(readMap(root).map?.tabs) ? readMap(root).map.tabs.filter((t) => t && typeof t === 'object') : []);
/** Every section id the tabs list, in page order (a repeat kept once). */
export const listedSections = (root = ROOT) => [...new Set(mapTabs(root).flatMap((t) => flatIds(t.sections)))];

/** The map as text, laid out the way the spec shows it: masthead words on one line, filters on one line, a tab per line. */
export function mapText(map) {
  const q = (v) => JSON.stringify(v ?? '');
  const known = ['title', 'description', 'prepared_by', 'date', 'logo', 'theme', 'fonts', 'frame', 'masthead', 'nav', 'nav_sits', 'card_frame', 'card_frames', 'filters', 'tabs'];
  const lines = ['{', `  "title": ${q(map.title)},`, `  "description": ${q(map.description)}, "prepared_by": ${q(map.prepared_by)}, "date": ${q(map.date)}, "logo": ${q(map.logo)},`];
  const parts = [];
  for (const k of ['theme', 'fonts', 'frame', 'masthead', 'nav', 'nav_sits', 'card_frame']) if (map[k]) parts.push(`  "${k}": ${q(map[k])},`);
  if (map.card_frames && Object.keys(map.card_frames).length) parts.push(`  "card_frames": ${JSON.stringify(map.card_frames)},`);
  lines.push(...parts);
  for (const k of Object.keys(map)) if (!known.includes(k)) lines.push(`  ${JSON.stringify(k)}: ${JSON.stringify(map[k])},`);
  const filters = Object.entries(map.filters ?? {});
  const one = `{ ${filters.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`;
  if (!filters.length) lines.push('  "filters": {},');
  else if (one.length <= 110) lines.push(`  "filters": ${one},`);
  else lines.push('  "filters": {', ...filters.map(([k, v], i) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}${i < filters.length - 1 ? ',' : ''}`), '  },');
  const tabs = map.tabs ?? [];
  lines.push('  "tabs": [', ...tabs.map((t, i) => {
    const { id, label, sections, ...rest } = t;
    const extra = Object.entries(rest).map(([k, v]) => `, ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join('');
    return `    { "id": ${JSON.stringify(id)}, "label": ${JSON.stringify(label)}, "sections": [${(sections ?? []).map((x) => (Array.isArray(x) ? `[${x.map((y) => JSON.stringify(y)).join(', ')}]` : JSON.stringify(x))).join(', ')}]${extra} }${i < tabs.length - 1 ? ',' : ''}`;
  }), '  ]', '}');
  return `${lines.join('\n')}\n`;
}

export function writeMap(map, root = ROOT) {
  fs.writeFileSync(MAP_FILE(root), mapText(map));
}

/** Sets one line of the map (theme, fonts, card_frame, frame, masthead: a path from the dashboard folder, with forward slashes), or takes it
 *  out with null. Returns false when there is no map yet (npm run convert writes the lines when it writes the map). */
export function setMapLine(key, value, root = ROOT) {
  const map = readMap(root).map;
  if (!map) return false;
  if (value === null) delete map[key];
  else map[key] = String(value).split(path.sep).join('/');
  writeMap(map, root);
  return true;
}

/** Section files no tab lists: ids in Src/Sections, sorted by number. */
export function unlistedSections(root = ROOT) {
  const dir = path.join(root, 'Src', 'Sections');
  if (!fs.existsSync(dir)) return [];
  const listed = new Set(listedSections(root));
  return fs.readdirSync(dir).filter((f) => /^s\d+_[a-z0-9_]+\.jsx$/.test(f)).map((f) => f.slice(0, -4)).filter((id) => !listed.has(id))
    .sort((a, b) => Number(/^s(\d+)/.exec(a)[1]) - Number(/^s(\d+)/.exec(b)[1]));
}

// ---- the old form (what npm run convert takes out of the files)

/** A section file's text without `tab: '<id>'` in its meta; and the tab it held (or null). */
export function stripMetaTab(src) {
  const m = /export\s+const\s+meta\s*=\s*\{/.exec(src);
  if (!m) return { src, tab: null };
  let end = m.index + m[0].length;
  for (let depth = 1; end < src.length && depth > 0; end++) {
    if (src[end] === '{') depth++;
    else if (src[end] === '}') depth--;
  }
  let block = src.slice(m.index, end);
  const tab = /(?<![\w$])tab\s*:\s*(['"])([^'"]*)\1/.exec(block)?.[2] ?? null;
  if (tab === null) return { src, tab };
  const own = /^[ \t]*tab\s*:\s*(['"])[^'"]*\1\s*,?[ \t]*\r?\n/m;   // a line of its own
  if (own.test(block)) block = block.replace(own, '');
  else if (/(?<![\w$])tab\s*:\s*(['"])[^'"]*\1\s*,\s*/.test(block)) block = block.replace(/(?<![\w$])tab\s*:\s*(['"])[^'"]*\1\s*,\s*/, '');
  else block = block.replace(/\s*,\s*(?<![\w$])tab\s*:\s*(['"])[^'"]*\1/, '');
  return { src: src.slice(0, m.index) + block + src.slice(end), tab };
}

/** The tab ids and labels, and the section files in order, of an old-form Src/Sections/index.js text. */
export function readOldIndex(text) {
  const tabsBlock = /export\s+const\s+tabs\s*=\s*\[([\s\S]*?)\]\s*;/.exec(text)?.[1] ?? '';
  const tabs = [...tabsBlock.matchAll(/\{[^}]*\}/g)].map((m) => ({
    id: /id\s*:\s*['"]([^'"]+)['"]/.exec(m[0])?.[1], label: /label\s*:\s*['"]([^'"]+)['"]/.exec(m[0])?.[1],
  })).filter((t) => t.id);
  const file = Object.fromEntries([...text.matchAll(/import\s+\*\s+as\s+(\w+)\s+from\s+['"]\.\/(s\d+_[a-z0-9_]+)\.jsx['"]/g)].map((m) => [m[1], m[2]]));
  const list = /export\s+default\s+\[([\s\S]*?)\]\s*;/.exec(text)?.[1] ?? '';
  const order = [...list.replace(/\/\/.*$/gm, '').matchAll(/[A-Za-z_$][\w$]*/g)].map((m) => file[m[0]]).filter(Boolean);
  return { tabs, order, isOld: /export\s+default\s+\[/.test(text) };
}

/** Sets or (null) takes out one section's line of the map's "card_frames" object; the object goes when it is empty. */
export function setCardFrameIn(section, value, root = ROOT) {
  const map = readMap(root).map;
  if (!map) return false;
  const all = { ...(map.card_frames ?? {}) };
  if (value === null) delete all[section]; else all[section] = String(value).split(path.sep).join('/');
  if (Object.keys(all).length) map.card_frames = all; else delete map.card_frames;
  writeMap(map, root);
  return true;
}
