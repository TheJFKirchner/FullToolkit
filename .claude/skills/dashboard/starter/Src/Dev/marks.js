// Dev page only. Decides, per sentence, what is calculated, written or typed, from segments that say where each part
// came from. Segment: { text, calc?: { metric, format } } (a placeholder filled from data), { text, code: true } (text a
// function in code made) or { text } (wording). Returns pieces to draw: { text, cls, title, w, t }.
//   w on the first piece of each written sentence, t on each typed figure: what the corner counts.
const TYPED = /\$?\d[\d,]*(?:\.\d+)?(?:%|[KMB]\b)?/g;
const MARK = /([^]*)([\s\S]*?)/g;
const STRAY = /[]/g;

/** Wording that holds words.js marker characters (dev only) -> segments; the tagged parts become calculated figures. */
export function splitMarkers(text, code = false) {
  const out = [];
  let last = 0;
  for (const m of String(text).matchAll(MARK)) {
    if (m.index > last) out.push(code ? { text: text.slice(last, m.index), code: true } : { text: text.slice(last, m.index) });
    out.push({ text: m[2], calc: { metric: m[1], format: 'made by code' } });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(code ? { text: text.slice(last), code: true } : { text: text.slice(last) });
  return out.map((s) => ({ ...s, text: s.text.replace(STRAY, '') }));
}
export const strip = (text) => String(text ?? '').replace(MARK, '$2').replace(STRAY, '');

/** A block is a list of nodes, a node a list of segments. -> a list of pieces per node. */
export function markBlock(nodes) {
  const flat = [];
  nodes.forEach((segs, ni) => segs.forEach((s) => flat.push({ ...s, ni, start: 0 })));
  let whole = '';
  for (const s of flat) { s.start = whole.length; whole += s.text; }
  // sentences: end at . ! ? followed by space or the end (the point in 11.3M or 5.2% does not); trailing spaces belong to no sentence
  const sentences = [];
  for (const m of whole.matchAll(/(?:[^.!?]|[.!?](?=\S))+(?:[.!?]+(?=\s|$)|$)/g)) {
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    if (body) sentences.push({ from: m.index + lead, to: m.index + lead + body.length });
  }
  for (const se of sentences) {
    se.calc = flat.some((s) => (s.calc || s.code) && s.start < se.to && s.start + s.text.length > se.from);
  }
  // typed figures: numbers in wording (not calculated, not code)
  const typed = [];
  for (const s of flat) {
    if (s.calc || s.code) continue;
    for (const m of s.text.matchAll(TYPED)) typed.push({ from: s.start + m.index, to: s.start + m.index + m[0].length });
  }
  const out = nodes.map(() => []);
  const firstDone = new Set();
  for (const s of flat) {
    const end = s.start + s.text.length;
    const cuts = new Set([s.start, end]);
    for (const x of sentences) for (const c of [x.from, x.to]) if (c > s.start && c < end) cuts.add(c);
    for (const x of typed) for (const c of [x.from, x.to]) if (c > s.start && c < end) cuts.add(c);
    const pts = [...cuts].sort((a, b) => a - b);
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const text = whole.slice(a, b);
      const se = sentences.find((x) => a >= x.from && b <= x.to);
      const cls = [];
      let title; let w = false; let t = false;
      if (s.calc) {
        cls.push('dv-calc');
        title = s.calc.format === 'made by code' ? `Calculated: ${s.calc.metric}, made by code` : `Calculated: metric ${s.calc.metric}, format ${s.calc.format}`;
      } else if (s.code) {
        cls.push('dv-code');
        title = 'Made by code';
      } else {
        if (typed.some((x) => a >= x.from && b <= x.to)) { cls.push('dv-t'); title = 'Typed figure: a number typed into the words, not filled from data'; t = true; }
        if (se && !se.calc) {
          cls.push('dv-w');
          title = title ?? 'Written sentence: no calculated figure in it';
          if (!firstDone.has(se)) { firstDone.add(se); w = true; }
        }
      }
      out[s.ni].push({ text, cls: cls.join(' '), title, w, t });
    }
  }
  return out;
}
