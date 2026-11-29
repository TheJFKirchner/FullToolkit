// Words that switch with the numbers, for a section's headline (its title sentence), its note and its text items.
// A section's words are built from its analytic's metrics with these, never typed numbers: above or below, rose or
// fell, one or many, a list of names, "National" when nothing is chosen, so every sentence stays true under every
// filter choice. Import in a section file: import * as w from '../Lib/words.js';
//   export const headline = (m) => `${w.place(m.region)} revenue ${w.rose(m.change)} ${w.pct(m.change)} on the year before`;
// Numbers: money and counts print their size only (the words carry the sign); signed and rate keep the sign.
const ok = (v) => typeof v === 'number' && Number.isFinite(v);
const NA = 'n/a';
// Dev page only: with `tracking.on` the figures and switching words below come back wrapped in marker characters
// (\uE000 name \uE001 text \uE002) so the page can tell what code filled from what was typed. Off everywhere else.
export const tracking = { on: false };
const calc = (name, fn) => (...a) => { const t = fn(...a); return tracking.on ? `\uE000${name}\uE001${t}\uE002` : t; };

/** $555 (size only; the words carry the sign). */
const money_ = (v) => (ok(v) ? `$${Math.round(Math.abs(v)).toLocaleString('en-US')}` : NA);
/** $412.37 */
const cents_ = (v) => (ok(v) ? `$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : NA);
/** $35.0B, $913.2M, $45K (size only) */
const compact_ = (v) => {
  if (!ok(v)) return NA;
  const a = Math.abs(v);
  return a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `$${Math.round(a / 1e3)}K` : `$${Math.round(a)}`;
};
/** 5.3 million, 913,200 (a count) */
const number_ = (v) => (!ok(v) ? NA : Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)} million` : Math.round(v).toLocaleString('en-US'));

/** A ratio as a rate: 6.3%, or -1.0% when it falls. */
const rate_ = (v, d = 1) => (ok(v) ? `${v < 0 ? '-' : ''}${(Math.abs(v) * 100).toFixed(d)}%` : NA);
/** A ratio with its sign: +6.3%, -1.0%. */
const signed_ = (v, d = 1) => (ok(v) ? `${v < 0 ? '-' : '+'}${(Math.abs(v) * 100).toFixed(d)}%` : NA);
/** A ratio's size only: 6.3% (the words carry the direction). */
const pct_ = (v, d = 1) => (ok(v) ? `${(Math.abs(v) * 100).toFixed(d)}%` : NA);
/** A difference of two ratios: 5.5 points (size only). */
const pts_ = (v, d = 1) => (ok(v) ? `${(Math.abs(v) * 100).toFixed(d)} points` : NA);
/** The same, short: 5.5 pts */
const ptsShort_ = (v, d = 1) => (ok(v) ? `${(Math.abs(v) * 100).toFixed(d)} pts` : NA);

/** above / below / level with, with a band either side that counts as level. */
const side_ = (v, band = 0) => (v > band ? 'above' : v < -band ? 'below' : 'level with');
/** more / less */
const moreLess_ = (v) => (v >= 0 ? 'more' : 'less');
/** higher / lower */
const higher_ = (v) => (v >= 0 ? 'higher' : 'lower');
/** up / down */
const upDown_ = (v) => (v >= 0 ? 'up' : 'down');
/** faster than / slower than / at the same pace as */
const pace_ = (v, band = 0.0005) => (v > band ? 'faster than' : v < -band ? 'slower than' : 'at the same pace as');
/** rose / fell / held level (a ratio; band in ratio terms) */
const rose_ = (v, band = 0.0005) => (v > band ? 'rose' : v < -band ? 'fell' : 'held level');
/** rising / falling / flat */
const rising_ = (v, band = 0.0005) => (v > band ? 'rising' : v < -band ? 'falling' : 'flat');
/** speeding up / slowing / holding steady: a rate now against the same rate before (band in ratio terms). */
const speed_ = (now, then, band = 0.002) => (now - then > band ? 'speeding up' : then - now > band ? 'slowing' : 'holding steady');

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
export const cap = (s) => (s ? String(s).replace(/^((?:\uE000[^\uE001]*\uE001)*)([\s\S])/, (_, mark, c) => mark + c.toUpperCase()) : s);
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

// the figures and switching words, tagged for the dev page (see `tracking`)
export const money = calc('w.money', money_);
export const cents = calc('w.cents', cents_);
export const compact = calc('w.compact', compact_);
export const number = calc('w.number', number_);
export const rate = calc('w.rate', rate_);
export const signed = calc('w.signed', signed_);
export const pct = calc('w.pct', pct_);
export const pts = calc('w.pts', pts_);
export const ptsShort = calc('w.ptsShort', ptsShort_);
export const side = calc('w.side', side_);
export const moreLess = calc('w.moreLess', moreLess_);
export const higher = calc('w.higher', higher_);
export const upDown = calc('w.upDown', upDown_);
export const pace = calc('w.pace', pace_);
export const rose = calc('w.rose', rose_);
export const rising = calc('w.rising', rising_);
export const speed = calc('w.speed', speed_);
export const people = number;
