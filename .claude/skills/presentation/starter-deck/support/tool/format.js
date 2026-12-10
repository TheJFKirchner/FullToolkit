// Number formats (FORMATS, also used by sections when drawing) and section notes: text with {metric|format} or
// {metric|format:arg} references, never typed numbers. Metric values come from the section's analytic
// ("metrics" in its result) for the current filters, so a note updates with filters and survives export.
// Bad reference (unknown metric/format) -> visible "[missing: ...]"; Tools/check.mjs fails on it.
// Metric that is null (e.g. not enough history) -> "n/a".

const NA = 'n/a';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 913200 -> "913.2K", 150000 -> "150K", 90 -> "90": a decimal only when it says something */
const abbreviate = (v) => {
  const a = Math.abs(v);
  const [div, unit] = a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'K'] : [1, ''];
  return `${(a / div).toFixed(unit ? 1 : 0).replace(/\.0$/, '')}${unit}`;
};

/** Python's f"{x:.Nf}" for x >= 0: the exact value rounded, a tie going to the even digit (toFixed sends a tie up) */
const pyFixed = (x, d) => {
  const s = x.toFixed(d), n = Math.min(100, d + 70), full = x.toFixed(n), rest = full.slice(full.length - (n - d));
  if (!/^50*$/.test(rest)) return s;
  const cut = full.slice(0, full.length - rest.length).replace(/\.$/, '');
  return Number(cut.slice(-1)) % 2 === 0 ? cut : s;
};
/** older reports' short form: one decimal under ten (4.2M, 9K), else whole (412K, 12M, 1,250); cur: "$"; plus: "+" when positive */
const brief = (v, cur, plus) => {
  if (!isNum(v)) return NA;
  let a = Math.abs(v), unit = '';
  for (const [size, u] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (a >= size) { a /= size; unit = u; break; }
  const s = (a < 10 ? pyFixed(a, 1).replace(/\.0$/, '') : pyFixed(a, 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')) + unit;
  const shown = /[1-9]/.test(s);
  return (v < 0 && shown ? '-' : plus && v > 0 && shown ? '+' : '') + (cur ? '$' : '') + s;
};

export const FORMATS = {
  // percent of a fraction (0.052 -> "5.2%"); shows magnitude only, pair with {x|direction} for the sign
  pct: (v, arg = '1') => {
    const d = Number(arg);
    if (!Number.isInteger(d) || d < 0 || d > 6) throw new Error(`pct decimals must be 0-6, got "${arg}"`);
    return isNum(v) ? `${(Math.abs(v) * 100).toFixed(d)}%` : NA;
  },
  // difference of two rates (0.06) -> "6.0 points"; magnitude only, pair with direction or wording for the sign
  pts: (v, arg = '1') => {
    const d = Number(arg);
    if (!Number.isInteger(d) || d < 0 || d > 3) throw new Error(`pts decimals must be 0-3, got "${arg}"`);
    return isNum(v) ? `${(Math.abs(v) * 100).toFixed(d)} points` : NA;
  },
  // currency; default: no decimals unless |v| < 100; money:0 / money:2 force decimals
  money: (v, arg) => {
    const d = arg === undefined ? null : Number(arg);
    if (d !== null && (!Number.isInteger(d) || d < 0 || d > 2)) throw new Error(`money decimals must be 0-2, got "${arg}"`);
    if (!isNum(v)) return NA;
    const digits = d ?? (Math.abs(v) < 100 ? 2 : 0);
    return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });
  },
  // short currency: $913.2M, $1.4B, $45.3K
  compact: (v) => (isNum(v) ? `${v < 0 ? '-' : ''}$${abbreviate(v)}` : NA),
  // short plain number (no currency): 913.2M, 1.4B, 45.3K
  short: (v) => (isNum(v) ? `${v < 0 ? '-' : ''}${abbreviate(v)}` : NA),
  // older reports' short form (a report's old {x:short}): 4.2M, 412K, 12M; $brief with a dollar; +brief, +$brief with a sign
  brief: (v) => brief(v, false, false),
  '$brief': (v) => brief(v, true, false),
  '+brief': (v) => brief(v, false, true),
  '+$brief': (v) => brief(v, true, true),
  // "2026-06" or "2026-06-01" -> "Jun 2026" (the year in full: "Jun 26" reads like a day of the month)
  month: (v) => {
    const m = /^(\d{4})-(\d{2})/.exec(String(v ?? ''));
    if (m) return `${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
    return v === null || v === undefined ? NA : String(v);
  },
  int: (v) => (isNum(v) ? Math.round(v).toLocaleString('en-US') : NA),
  // plain number with N decimals (default 1): 4.8
  num: (v, arg = '1') => {
    const d = Number(arg);
    if (!Number.isInteger(d) || d < 0 || d > 6) throw new Error(`num decimals must be 0-6, got "${arg}"`);
    return isNum(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : NA;
  },
  // fractional change in words: "up 5.2%", "down 3.1%", or "flat" within half a percent; arg = decimals (default 1)
  change: (v, arg = '1') => {
    const d = Number(arg);
    if (!Number.isInteger(d) || d < 0 || d > 3) throw new Error(`change decimals must be 0-3, got "${arg}"`);
    if (!isNum(v)) return NA;
    return v > 0.005 ? `up ${(v * 100).toFixed(d)}%` : v < -0.005 ? `down ${(-v * 100).toFixed(d)}%` : 'flat';
  },
  // fractional change -> rose / fell / was flat; arg = flat band in percent (default 0.5)
  direction: (v, arg = '0.5') => {
    const band = Number(arg);
    if (!Number.isFinite(band) || band < 0) throw new Error(`direction band must be a number >= 0, got "${arg}"`);
    if (!isNum(v)) return NA;
    return v > band / 100 ? 'rose' : v < -band / 100 ? 'fell' : 'was flat';
  },
  // fractional change with its sign: "+6.3%", "-1.0%"; arg = decimals (default 1)
  signed: (v, arg = '1') => {
    const d = Number(arg);
    if (!Number.isInteger(d) || d < 0 || d > 3) throw new Error(`signed decimals must be 0-3, got "${arg}"`);
    return isNum(v) ? `${v < 0 ? '-' : '+'}${(Math.abs(v) * 100).toFixed(d)}%` : NA;
  },
  name: (v) => (v === null || v === undefined || v === '' ? NA : String(v)),
};

/* The slide-deck tool's older formats that no existing format prints character for character (its {x:$short} is {x|$abbr};
   its "," "0" "$0" ",.2" "$,.2" are the library's own "," ",.0" "$," ",.2" "$,.2"): $abbr / abbr 4.2M, 41M, 412K, 45.67 (one
   decimal under ten units, else whole; under 1,000: whole from 100, else up to two decimals); $amount $1,209.46 (up to two
   decimals); percent 5.2% (a fraction, up to one decimal, its minus kept, commas from 1,000%). :N gives exactly N decimals
   (0-3). "+" before one shows the sign, "abs-" drops it (abs-amount: the size as "," prints it); a figure that rounds to zero
   has no sign. month_long "March 2026"; year "2026". */
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const deckFigure = (v, kind, arg, sign) => {
  let dec;
  if (arg !== undefined) {
    dec = Number(arg);
    if (!Number.isInteger(dec) || dec < 0 || dec > 3 || String(dec) !== String(arg).trim()) throw new Error(`${kind} decimals must be 0-3, got "${arg}"`);
  }
  if (!isNum(v)) return NA;
  if (kind === 'percent') v *= 100;
  if (sign === 'abs') v = Math.abs(v);
  const loc = (x, lo, hi) => x.toLocaleString('en-US', { minimumFractionDigits: lo, maximumFractionDigits: hi });
  const neg = v < 0 ? '-' : '', a = Math.abs(v), cur = kind[0] === '$' ? '$' : '';
  const [unit, size] = a >= 1e9 ? ['B', 1e9] : a >= 1e6 ? ['M', 1e6] : a >= 1e3 ? ['K', 1e3] : ['', 1];
  let s;
  if (/abbr$/.test(kind)) s = neg + cur + (dec === undefined ? loc(a / size, 0, size === 1 ? (a >= 100 ? 0 : 2) : a / size < 10 ? 1 : 0) : loc(a / size, dec, dec)) + unit;
  else if (kind === 'percent') s = neg + (dec === undefined ? loc(Math.round(a * 10) / 10, 0, 2) : loc(a, dec, dec)) + '%';
  else s = neg + cur + (dec === undefined ? loc(a, 0, 2) : loc(a, dec, dec));
  if (!/[1-9]/.test(s)) s = s.replace('-', '');
  return sign === '+' && v > 0 && /[1-9]/.test(s) ? `+${s}` : s;
};
for (const kind of ['$abbr', 'abbr', '$amount', 'amount', 'percent']) {
  for (const sign of kind === 'amount' ? ['abs-'] : ['', '+', 'abs-']) FORMATS[sign + kind] = (v, arg) => deckFigure(v, kind, arg, sign.replace('-', ''));
}
FORMATS.month_long = (v) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(v ?? ''));
  if (m && MONTHS_LONG[Number(m[2]) - 1]) return `${MONTHS_LONG[Number(m[2]) - 1]} ${m[1]}`;
  return v === null || v === undefined ? NA : String(v);
};
FORMATS.year = (v) => {
  const m = /^(\d{4})(?!\d)/.exec(String(v ?? ''));
  return m ? m[1] : v === null || v === undefined ? NA : String(v);
};

const REF = /\{([^{}]*)\}/g;

/** All {…} references in a template: [{ raw, metric, format, arg }]. */
export function parseRefs(template) {
  return [...template.matchAll(REF)].map((m) => {
    const [metric = '', fmt = ''] = m[1].split('|').map((s) => s.trim());
    const [format, arg] = fmt.split(':').map((s) => s.trim());
    return { raw: m[0], inner: m[1], metric, format: format || null, arg: arg || undefined };
  });
}

/** Render one template string with metric values -> { segments: [{ text, missing? }], problems: [string] }. */
export function renderTemplate(template, values = {}) {
  const segments = [];
  const problems = [];
  let last = 0;
  for (const m of template.matchAll(REF)) {
    if (m.index > last) segments.push({ text: template.slice(last, m.index) });
    last = m.index + m[0].length;
    const [ref] = parseRefs(m[0]);
    const fail = (why) => {
      problems.push(`${m[0]}: ${why}`);
      segments.push({ text: `[missing: ${ref.inner}]`, missing: true });
    };
    if (!ref.metric || !(ref.metric in values)) fail(`unknown metric "${ref.metric}" (the section's analytic returns: ${Object.keys(values).join(', ') || 'none'})`);
    else if (!ref.format) fail('no format (use {metric|format})');
    else if (!(ref.format in FORMATS)) fail(`unknown format "${ref.format}"`);
    else {
      try {
        segments.push({ text: FORMATS[ref.format](values[ref.metric], ref.arg) });
      } catch (e) {
        fail(e.message);
      }
    }
  }
  if (last < template.length) segments.push({ text: template.slice(last) });
  return { segments, problems };
}

/** {metric|pct}, |pts, |change and |direction take a ratio (0.066 -> "6.6%"). A metric over 2 given to one of them
 *  is most likely already in percent (6.6 -> "660.0%"): one line per such reference. */
export function ratioProblems(template, values = {}) {
  return parseRefs(template)
    .filter((r) => ['pct', 'pts', 'change', 'direction', 'signed'].includes(r.format) && isNum(values[r.metric]) && Math.abs(values[r.metric]) > 2)
    .map((r) => `${r.raw} prints "${r.format === 'direction' ? FORMATS.change(values[r.metric]) : FORMATS[r.format](values[r.metric], r.arg)}": ${r.format} takes a ratio (0.066 prints 6.6%) and "${r.metric}" is ${values[r.metric]}; return the ratio from Python (divide by 100), or write {${r.metric}|num:1}% for a value already in percent`);
}

/** Split a note into blocks: paragraphs and "- " bullet lists. HTML comments are dropped. */
export function parseBlocks(markdown) {
  const clean = markdown.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!clean) return [];
  return clean.split(/\n\s*\n/).map((chunk) => {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => l.startsWith('- '))) return { type: 'list', items: lines.map((l) => l.slice(2)) };
    return { type: 'p', text: lines.join(' ') };
  });
}

/** A full note with metric values -> { blocks: [{ type, segments | items: segments[] }], problems }. */
export function renderNote(markdown, values = {}) {
  const problems = [];
  const render = (t) => {
    const r = renderTemplate(t, values);
    problems.push(...r.problems);
    return r.segments;
  };
  const blocks = parseBlocks(markdown).map((b) =>
    b.type === 'list' ? { type: 'list', items: b.items.map(render) } : { type: 'p', segments: render(b.text) },
  );
  return { blocks, problems };
}
