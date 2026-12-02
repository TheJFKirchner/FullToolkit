// Section list (machinery, never edited): reads page-map.json (the tabs and their sections in order) and the section files.
// To add, move or drop a section: npm run new-section, or edit page-map.json. A section's file holds no tab.
const files = import.meta.glob('./s*_*.jsx', { eager: true });
const map = Object.values(import.meta.glob('../../page-map.json', { eager: true, import: 'default' }))[0] ?? {};
const byId = Object.fromEntries(Object.entries(files).map(([f, m]) => [f.replace(/^\.\/|\.jsx$/g, ''), m]));
const tabList = (Array.isArray(map.tabs) ? map.tabs : []).filter((t) => t && t.id);

export const tabs = tabList.map((t) => ({ id: t.id, label: t.label ?? t.id }));

const seen = new Set();   // a section listed twice is shown once (npm run check says so)
export default tabList.flatMap((t) => (Array.isArray(t.sections) ? t.sections : [])
  .filter((id) => byId[id] && !seen.has(id) && seen.add(id))
  .map((id) => ({ ...byId[id], meta: { ...byId[id].meta, tab: t.id } })));
