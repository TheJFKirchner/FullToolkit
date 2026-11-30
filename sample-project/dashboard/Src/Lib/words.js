// Words that switch with the numbers, for a section's headline (its title sentence), its note and its text items.
// A section's words are built from its analytic's metrics with these, never typed numbers: above or below, rose or
// fell, one or many, a list of names, "National" when nothing is chosen, so every sentence stays true under every
// filter choice. Import in a section file: import * as w from '../Lib/words.js';
//   export const headline = (m) => `${w.place(m.region)} revenue ${w.rose(m.change)} ${w.pct(m.change)} on the year before`;
// Numbers: money and counts print their size only (the words carry the sign); signed and rate keep the sign.
const ok = (v) => typeof v === 'number' && Number.isFinite(v);
const NA = 'n/a';

/** $555 (size only; the words carry the sign). */
export let money = (v) => (ok(v) ? `$${Math.round(Math.abs(v)).toLocaleString('en-US')}` : NA);
/** $412.37 */
export let cents = (v) => (ok(v) ? `$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : NA);
/** $35.0B, $913.2M, $45K (size only) */
export let compact = (v) => {
  if (!ok(v)) return NA;
  const a = Math.abs(v);
  return a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `$${Math.round(a / 1e3)}K` : `$${Math.round(a)}`;
};
/** 5.3 million, 913,200 (a count) */
export let number = (v) => (!ok(v) ? NA : Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : Math.round(v).toLocaleString('en-US'));
export let people = number;
/** A ratio as a rate: 6.3%, or -1.0% when it falls. */
export let rate = (v, d = 1) => (ok(v) ? `${v < 0 ? '-' : ''}${(Math.abs(v) * 100).toFixed(d)}%` : NA);
/** A ratio with its sign: +6.3%, -1.0%. */
export let signed = (v, d = 1) => (ok(v) ? `${v < 0 ? '-' : '+'}${(Math.abs(v) * 100).toFixed(d)}%` : NA);
/** A ratio's size only: 6.3% (the words carry the direction). */
export let pct = (v, d = 1) => (ok(v) ? `${(Math.abs(v) * 100).toFixed(d)}%` : NA);
/** A difference of two ratios: 5.5 points (size only). */
export let pts = (v, d = 1) => (ok(v) ? `${(Math.abs(v) * 100).toFixed(d)} points` : NA);
/** The same, short: 5.5 pts */
export let ptsShort = (v, d = 1) => (ok(v) ? `${(Math.abs(v) * 100).toFixed(d)} pts` : NA);

/** above / below / level with, with a band either side that counts as level. */
export let side = (v, band = 0) => (v > band ? 'above' : v < -band ? 'below' : 'level with');
/** more / less */
export let moreLess = (v) => (v >= 0 ? 'more' : 'less');
/** higher / lower */
export let higher = (v) => (v >= 0 ? 'higher' : 'lower');
/** up / down */
export let upDown = (v) => (v >= 0 ? 'up' : 'down');
/** faster than / slower than / at the same pace as */
export let pace = (v, band = 0.0005) => (v > band ? 'faster than' : v < -band ? 'slower than' : 'at the same pace as');
/** rose / fell / held level (a ratio; band in ratio terms) */
export let rose = (v, band = 0.0005) => (v > band ? 'rose' : v < -band ? 'fell' : 'held level');
/** rising / falling / flat */
export let rising = (v, band = 0.0005) => (v > band ? 'rising' : v < -band ? 'falling' : 'flat');
/** speeding up / slowing / holding steady: a rate now against the same rate before (band in ratio terms). */
export let speed = (now, then, band = 0.002) => (now - then > band ? 'speeding up' : then - now > band ? 'slowing' : 'holding steady');

/** 1st, 2nd, 3rd, 4th, 11th, 22nd */
export const ordinal = (n) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
  return `${n}${s}`;
};
/** "1 state", "12 states" (the number and the word). */
export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "state" or "states" (the word only). */
export const plural = (n, one, many = `${one}s`) => (n === 1 ? one : many);
/** "is" or "are" */
export const isAre = (n) => (n === 1 ? 'is' : 'are');
/** "A", "A and B", "A, B and C" */
export const list = (xs) => {
  const a = (xs ?? []).filter((x) => x !== null && x !== undefined && x !== '');
  return a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
};
/** First letter capital. */
export let cap = (s) => (s ? String(s)[0].toUpperCase() + String(s).slice(1) : s);
/** "12 of 51", or "all 12" when every one is. */
export const of = (n, total) => (n === total ? `all ${total}` : `${n} of ${total}`);

/** The place or group chosen, or the words for none chosen: place(m.region) -> "West" or "National". A filter at
 *  "All", empty or missing counts as none chosen. */
export const place = (v, none = 'National') => (v === null || v === undefined || v === '' || v === 'All' ? none : String(v));
/** Is something chosen? (a filter's value, or a metric carrying it) */
export const chosen = (v) => !(v === null || v === undefined || v === '' || v === 'All');
/** The values chosen in a multi-select, in words: "" when none or all, " for A", " for A and B", " for 3 chosen
 *  categories". values: a list, or a "A|B" filter value. */
export const forChosen = (values, what = 'groups') => {
  const a = (Array.isArray(values) ? values : String(values ?? '').split('|')).filter((x) => chosen(x));
  return !a.length ? '' : a.length <= 2 ? ` for ${list(a)}` : ` for ${a.length} chosen ${what}`;
};

/** A name or text put inside HTML. */
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A figure spot in a text item's HTML (spots are numbered in page order: figure, figure-2 ...). */
export const fig = (text, n = 1) => `<span data-spot="figure${n > 1 ? `-${n}` : ''}">${esc(text)}</span>`;
/** HTML as plain words (a text item's headline as the section's title). */
export const plain = (html) => String(html ?? '').replace(/<[^>]+>/g, '').replace(/&#183;/g, '·').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

// Dev page only (Src/Dev/kit.jsx calls this once; nothing else does, so the served and offline pages hold the plain
// helpers above). While state.on is set, the figures and switching words come back wrapped in marker characters
// (\uE000 name \uE001 text \uE002), so the dev page can tell what code filled from what was typed.
let tracked = false;
export function trackWords(state) {
  if (tracked) return;
  tracked = true;
  const tag = (name, fn) => (...a) => { const t = fn(...a); return state.on ? `\uE000w.${name}\uE001${t}\uE002` : t; };
  [money, cents, compact, number, rate, signed, pct, pts, ptsShort] = [tag('money', money), tag('cents', cents), tag('compact', compact),
    tag('number', number), tag('rate', rate), tag('signed', signed), tag('pct', pct), tag('pts', pts), tag('ptsShort', ptsShort)];
  [side, moreLess, higher, upDown, pace, rose, rising, speed] = [tag('side', side), tag('moreLess', moreLess), tag('higher', higher),
    tag('upDown', upDown), tag('pace', pace), tag('rose', rose), tag('rising', rising), tag('speed', speed)];
  people = number;
  cap = (s) => (s ? String(s).replace(/^((?:\uE000[^\uE001]*\uE001)*)([\s\S])/, (_, mark, c) => mark + c.toUpperCase()) : s);   // past a marker
}
