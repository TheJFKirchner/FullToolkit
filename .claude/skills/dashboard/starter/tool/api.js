// Where the page gets its map, figures and commentary. A dashboard (and dev mode): the Python server, on each choice.
// A report's sent file: the answers python tool/build.py worked out once, with no filter, packed into the page ("dash-baked").
import baked from "dash-baked";

const ask = (url) => fetch(url).then((r) => r.json());
const answer = (v) => Promise.resolve(v);

export const isBaked = !!baked;

export function getMap() {
  return baked ? answer(baked.map) : ask("/api/map");
}

export function getFigure(name, chosen) {
  if (baked) {
    const got = baked.figures[name];
    return answer(got || { error: `${name}: not worked out at build; run python tool/build.py` });
  }
  return ask(`/api/figure?name=${encodeURIComponent(name)}&f=${encodeURIComponent(JSON.stringify(chosen || {}))}`);
}

export function getCommentary(chosen) {
  return baked ? answer(baked.commentary) : ask(`/api/commentary?f=${encodeURIComponent(JSON.stringify(chosen || {}))}`);
}
