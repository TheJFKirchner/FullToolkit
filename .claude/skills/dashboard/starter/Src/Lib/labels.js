// Dev labels: S5 · paid-by-lob for a section, F1 · region for a filter. Read by the dev page and by npm run status.
// A section's number and name come from its id (s5_paid_by_lob); nothing is stored. Nothing here reaches the served or offline page.
export const sectionLabel = (id) => {
  const m = /^s(\d+)_(.+)$/.exec(String(id));
  return m ? `S${m[1]} · ${m[2].replace(/_/g, '-')}` : String(id);
};
/** A filter's label: its place in the page's list of filters (first use by the sections) and its name. */
export const filterLabel = (name, order) => {
  const i = order.indexOf(name);
  return `F${i < 0 ? '?' : i + 1} · ${String(name).replace(/_/g, '-')}`;
};
/** The short form, used in part names (S5.title) and requests: S5, F1, C1. */
export const shortLabel = (label) => String(label).split(' ')[0];
