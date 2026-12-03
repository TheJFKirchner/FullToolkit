// Section list (machinery, never edited): reads page-map.json (the tabs and their sections in order) and the section files.
// To add, move or drop a section: npm run new-section, or edit page-map.json. A section's file holds no tab.
// A row in a tab's list (a nested list) gives each of its sections meta.row (the row's id) and meta.share (its width).
import { layoutOf } from '../Lib/rows.js';
const files = import.meta.glob('./s*_*.jsx', { eager: true });
const map = Object.values(import.meta.glob('../../page-map.json', { eager: true, import: 'default' }))[0] ?? {};
const byId = Object.fromEntries(Object.entries(files).map(([f, m]) => [f.replace(/^\.\/|\.jsx$/g, ''), m]));
const noTitle = new Set(Array.isArray(map.no_title) ? map.no_title : []);   // page map "no_title": sections drawn without their headline
const tabList = (Array.isArray(map.tabs) ? map.tabs : []).filter((t) => t && t.id);

export const tabs = tabList.map((t) => ({ id: t.id, label: t.label ?? t.id }));

const seen = new Set();   // a section listed twice is shown once (npm run check says so)
export default tabList.flatMap((t) => layoutOf(t.sections)
  .filter(({ id }) => byId[id] && !seen.has(id) && seen.add(id))
  .map(({ id, row, share }) => ({ ...byId[id], meta: { ...byId[id].meta, tab: t.id, ...(noTitle.has(id) ? { noTitle: true } : {}), ...(row === null ? {} : { row: `${t.id}:${row}`, share }) } })));
