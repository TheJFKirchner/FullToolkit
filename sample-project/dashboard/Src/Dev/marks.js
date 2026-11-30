// Dev page only. Decides, per sentence, what is calculated, written or typed, from segments that say where each part
// came from. Segment: { text, calc?: { metric, format } } (a placeholder filled from data), { text, code: true } (text a
// function in code made) or { text } (wording). Returns pieces to draw: { text, cls, title, w, t, missing }.
//   w on the first piece of each written sentence, t on each typed figure: what the corner counts.
//   f on each piece of a formula sentence (green); s on each piece of a sentence that can be checked: its fingerprint.
// a number in the words with its sign or unit ($8.5M, -6.0%, 30 days, 12 percent); not the digits inside a name (Q3,
// COVID-19, s1_paid), not a bare year (1900 to 2099)
const TYPED = /(?:(?<!\w)[-+])?(?<![\w.,$]|[A-Za-z_]-)\$?\d+(?:,\d{3})*(?:\.\d+)?(?:%|[KMB]\b|\s(?:percent|points?|pts|bps|days?|weeks?|months?|years?)\b)?/g;
const YEAR = /^(?:19|20)\d\d$/;
// a point that does not end a sentence: after these words or dotted letters (e.g., i.e., U.S.)
const NOT_END = /(?:^|[\s(])(?:Dr|Mr|Mrs|Ms|Prof|St|No|vs|approx|(?:[A-Za-z]\.)+[A-Za-z])$/i;
/** A short fingerprint of a text (FNV-1a, 8 hex): what dev-checked.json keeps instead of the words. */
export const fingerprint = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
};
const MARK = /([^]*)([\s\S]*?)/g;
const STRAY = /[]/g;

/** Wording that holds words.js marker characters (dev only) -> segments; the tagged parts become calculated figures. */
export function splitMarkers(text, code = false) {
  const out = [];
  let last = 0;
  for (const m of String(text).matchAll(MARK)) {
    if (m.index > last) out.push(code ? { text: text.slice(last, m.index), code: true } : { text: text.slice(last, m.index) });
    const [metric, format] = m[1].split('|');   // w.pct (a words.js helper) or metric|format (a placeholder in a text item)
    out.push({ text: m[2], calc: { metric, format: format ?? 'made by code' } });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(code ? { text: text.slice(last), code: true } : { text: text.slice(last) });
  return out.map((s) => ({ ...s, text: s.text.replace(STRAY, '') }));
}
export const strip = (text) => String(text ?? '').replace(MARK, '$2').replace(STRAY, '');
/** HTML with the markers taken out of its tags (attributes) and its script and style blocks: they are never marked. */
export const stripTags = (html) => String(html).replace(/<(script|style)\b[\s\S]*?<\/\1\s*>|<[^>]*>/gi, strip);

/** A block is a list of nodes, a node a list of segments. -> a list of pieces per node. leadIn: where a bold lead-in ends. */
export function markBlock(nodes, leadIn = -1) {
  const flat = [];
  nodes.forEach((segs, ni) => segs.forEach((s) => flat.push({ ...s, ni, start: 0 })));
  let whole = '';
  for (const s of flat) { s.start = whole.length; whole += s.text; }
  // sentences: end at . ! ? followed by a space or the end (the point in 11.3M or 5.2% does not; nor see NOT_END);
  // leadIn: the end of a bold lead-in ("Volume." before the bullet's sentence) is not an end either
  const ends = [];
  for (const m of whole.matchAll(/[.!?]+(?=\s|$)/g)) {
    const end = m.index + m[0].length;
    if (end === leadIn || NOT_END.test(whole.slice(0, m.index))) continue;
    ends.push(end);
  }
  const sentences = [];
  let from = 0;
  for (const to of [...ends, whole.length]) {
    const raw = whole.slice(from, to);
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    if (body) sentences.push({ from: from + lead, to: from + lead + body.length });
    from = to;
  }
  for (const se of sentences) {
    se.calc = flat.some((s) => (s.calc || s.code) && s.start < se.to && s.start + s.text.length > se.from);
  }
  // typed figures: numbers in wording (not calculated, not code)
  const typed = [];
  for (const s of flat) {
    if (s.calc || s.code) continue;
    for (const m of s.text.matchAll(TYPED)) if (!YEAR.test(m[0])) typed.push({ from: s.start + m.index, to: s.start + m.index + m[0].length });
  }
  // a sentence can be checked when it holds no calculated figure, or holds a typed figure; its fingerprint is its words
  // with each calculated figure as its metric, so a filter or a data change does not change it
  for (const se of sentences) {
    let words = '';
    for (const s of flat) {
      const a = Math.max(s.start, se.from);
      const b = Math.min(s.start + s.text.length, se.to);
      if (a >= b) continue;
      words += s.calc ? `{${s.calc.metric}}` : whole.slice(a, b);
    }
    se.words = words.replace(/\s+/g, ' ').trim();
    se.fp = fingerprint(se.words);
    se.check = !se.calc || typed.some((x) => x.from >= se.from && x.to <= se.to);
  }
  const out = nodes.map(() => []);
  const firstDone = new Set();
  for (const s of flat) {
    if (s.missing) { out[s.ni].push({ text: s.text, missing: true }); continue; }   // [missing: ...], as the plain page shows it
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
      const f = !!se?.calc;
      if (s.calc) {
        cls.push('dv-calc');
        if (f) cls.push('dv-f');
        title = s.calc.format === 'made by code' ? `Calculated: ${s.calc.metric}, made by code`
          : s.calc.format === 'figure spot' ? `Calculated: ${s.calc.metric}, figure spot` : `Calculated: metric ${s.calc.metric}, format ${s.calc.format}`;
      } else if (s.code) {
        cls.push('dv-code', 'dv-f');
        title = 'Made by code';
      } else {
        if (typed.some((x) => a >= x.from && b <= x.to)) { cls.push('dv-t'); title = 'Typed figure: a number typed into the words, not filled from data'; t = true; }
        if (se && !se.calc) {
          cls.push('dv-w');
          title = title ?? 'Written sentence: no calculated figure in it';
          if (!firstDone.has(se)) { firstDone.add(se); w = true; }
        }
        if (f && !t) cls.push('dv-f');
      }
      out[s.ni].push({ text, cls: cls.join(' '), title, w, t, s: se?.check ? se.fp : undefined });
    }
  }
  return out;
}
