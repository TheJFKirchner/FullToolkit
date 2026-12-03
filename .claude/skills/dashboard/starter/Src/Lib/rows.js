// Reads a page-map tab's "sections" list: plain ids and rows (a nested list of "id" or "id:N", N = width share). Pure; the page and the tools share it.
//   splitEntry("s6_trend:2") -> { id: "s6_trend", share: 2, bad: false }   (no ":N": share 1; ":x" or ":0": bad)
//   flatIds(sections)        -> section ids in page order, rows opened, ":N" taken off (a row inside a row is skipped)
//   layoutOf(sections)       -> [{ id, row (row number or null), share }] in page order
export function splitEntry(entry) {
  const text = String(entry ?? '');
  const at = text.indexOf(':');
  if (at < 0) return { id: text, share: 1, bad: false };
  const raw = text.slice(at + 1);
  const bad = !/^[1-9]\d*$/.test(raw);
  return { id: text.slice(0, at), share: bad ? 1 : Number(raw), bad };
}

export function layoutOf(sections) {
  const out = [];
  (Array.isArray(sections) ? sections : []).forEach((e, i) => {
    if (typeof e === 'string') out.push({ id: splitEntry(e).id, row: null, share: 1 });
    else if (Array.isArray(e)) for (const x of e) if (typeof x === 'string') out.push({ id: splitEntry(x).id, row: i, share: splitEntry(x).share });
  });
  return out;
}

export const flatIds = (sections) => layoutOf(sections).map((x) => x.id);
