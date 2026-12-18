// Where the page gets its map, figures and commentary. A dashboard (and dev mode): the Python server, on each choice.
// A report's sent file: the answers python tool/build.py worked out once, with no filter, packed into the page ("dash-baked").
// A dashboard's exported report (python reports/<name>.py, tool/export.py): the answers for every allowed combination of
// filter values, each under its combination ("keys" names the filters, in order).
import baked from "dash-baked";

const ask = (url) => fetch(url).then((r) => r.json());
const answer = (v) => Promise.resolve(v);
const combo = (chosen) => JSON.stringify(baked.keys.map((k) => (chosen || {})[k] ?? null));

export const isBaked = !!baked;

export function getMap() {
  return baked ? answer(baked.map) : ask("/api/map");
}

export function getFigure(name, chosen) {
  if (baked) {
    const set = baked.keys ? baked.figures[combo(chosen)] || {} : baked.figures;
    return answer(set[name] || { error: `${name}: not worked out for this choice; run the build or the report script again` });
  }
  return ask(`/api/figure?name=${encodeURIComponent(name)}&f=${encodeURIComponent(JSON.stringify(chosen || {}))}`);
}

export function getCommentary(chosen) {
  if (baked) return answer(baked.keys ? baked.commentary[combo(chosen)] || { file: null, items: [] } : baked.commentary);
  return ask(`/api/commentary?f=${encodeURIComponent(JSON.stringify(chosen || {}))}`);
}
