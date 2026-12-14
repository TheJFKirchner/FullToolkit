// Places one piece of commentary in a section: <Commentary id="C1" />. The words come from the words file in use
// (commentary/<version>.json in a report, commentary/<filter value>.json in a dashboard whose map names a "commentary"
// filter, else commentary/commentary.json): the item with that id. "commentary" a list: bullets.
// A dashboard item may carry "filters" (one item per scenario): the item shown is the one whose filters equal the filters now
// set among those the section follows; an item with no "filters" is shown when none of them is set. No match: nothing shows.
// The filter the map's "commentary" line names picks the words file, so it never counts in an item's scenario.
import { createContext, useContext } from "react";
import { SectionContext } from "./Section.jsx";
import { devOn } from "dash-dev";   /* the item's place, file and source go on the page only in dev mode */

export const CommentaryContext = createContext({ file: null, items: [] });

const isSet = (v) => (Array.isArray(v) ? v.length > 0 : v != null && v !== "");
const values = (v) => [].concat(v).map(String).sort();

/** the scenario now set: {filter: [values]} for the filters the section follows that are set */
function scenario(follows, chosen, by) {
  const out = {};
  (follows || []).forEach((n) => { if (n !== by && chosen && isSet(chosen[n])) out[n] = values(chosen[n]); });
  return out;
}

function same(a, b) {
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && JSON.stringify(a[k]) === JSON.stringify(b[k]));
}

/** the item to show for piece id, and its place in the file's items list (-1: none) */
export function pick(items, id, follows, chosen, by) {
  const now = scenario(follows, chosen, by);
  for (let i = 0; i < (items || []).length; i++) {
    const it = items[i];
    if (!it || it.id !== id) continue;
    const want = {};
    Object.entries(it.filters || {}).forEach(([k, v]) => { if (isSet(v)) want[k] = values(v); });
    if (same(want, now)) return { item: it, index: i };
  }
  return { item: null, index: -1 };
}

export function Commentary({ id }) {
  const doc = useContext(CommentaryContext) || {};
  const sec = useContext(SectionContext) || {};
  const { item, index } = pick(doc.items, id, sec.follows, sec.chosen, doc.by);
  const words = item ? item.commentary : null;
  if (words == null || words === "" || (Array.isArray(words) && !words.length)) return null;
  const lines = Array.isArray(words) ? words : [words];
  return (
    <div className="commentary" data-kind="commentary" data-piece={id}
      {...(devOn ? { "data-item": index, "data-file": doc.file || "", "data-bullets": Array.isArray(words) ? "1" : "0", "data-source": item.source || "" } : {})}>
      <ul>{lines.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  );
}
