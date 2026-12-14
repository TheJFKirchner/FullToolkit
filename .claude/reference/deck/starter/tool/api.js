// Where the deck gets its map, its slides' figures and its commentary. Dev mode: the Python server (tool/serve.py --dev).
// The built file: the answers python tool/build.py worked out once, packed into the page ("dash-baked").
import baked from "dash-baked";

const ask = (url) => fetch(url).then((r) => r.json());

export const isBaked = !!baked;

export function getMap() {
  return baked ? Promise.resolve(baked.map) : ask("/api/map");
}

/** every slide's figure at once: {S1: {data} or {error}} */
export function getFigures() {
  return baked ? Promise.resolve(baked.figures) : ask("/api/figures");
}

export function getCommentary() {
  return baked ? Promise.resolve(baked.commentary) : ask("/api/commentary");
}
