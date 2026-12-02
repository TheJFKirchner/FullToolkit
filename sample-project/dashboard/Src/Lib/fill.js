// What is left of filling: a text item's block (LY-10 to LY-15) gets its {metric|format} text filled and marked in dev
// mode, and the tools share the old format names. Charts, tables and hero cards are visual scripts now
// (Src/Sections/sN_<name>.visual.js, drawn by Src/Components/Item.jsx through host-runtime.js); nothing here touches them.
import { FORMATS } from './format.js';

export const SAMPLE_WORDS = ['Sample values', 'What is measured, the period and the basis', 'Heading: what', 'Caption: the'];
export const FORMAT_NAMES = ['$short', 'short', 'comma', ',', '$comma', '$,', '$', '$cents', 'pct', 'month'];
export const goodFormat = (s) => FORMAT_NAMES.includes(s) || /^\$?\.\d%$/.test(s) || String(s).includes('{');
export const pretty = (c) => String(c).replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase());
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

const abbreviate = (a) => {
  const [div, unit] = a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'K'] : [1, ''];
  const n = a / div;
  return (unit ? n.toFixed(1).replace(/\.0$/, '') : n.toLocaleString('en-US', { maximumFractionDigits: 2 })) + unit;
};

/** One value as text in an old-style format name (reword prints examples with it). */
export function fmt(v, spec = '') {
  if (v === null || v === undefined || v === '') return '';
  if (spec === 'month') return FORMATS.month(v);
  if (!isNum(v)) return String(v);
  const s = String(spec || '');
  if (s.includes('{')) return s.replace(/\{(?:value|c)(?::\w+)?\}/g, () => fmt(v, /\{(?:value|c):short\}/.test(s) ? 'short' : 'comma'));
  const cur = s.startsWith('$') ? '$' : '';
  const rest = cur ? s.slice(1) : s;
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (/^\.\d%$/.test(rest)) return `${sign}${(a * 100).toFixed(Number(rest[1]))}%`;
  if (rest === 'pct') return `${sign}${a.toLocaleString('en-US', { maximumFractionDigits: a < 10 ? 1 : 0 })}%`;
  if (rest === 'short') return sign + cur + abbreviate(a);
  if (cur && rest === 'cents') return sign + cur + a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (rest === 'comma' || rest === ',' || cur) return sign + cur + a.toLocaleString('en-US', { maximumFractionDigits: cur ? 0 : 2 });
  return sign + a.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** A text item's block with every {metric|format} in its text filled by text(t). Browser only. The rows and wiring
 *  arguments are unused (kept so dev mode's call is unchanged). Returns { html, problems }. */
export function fillHtml(markup, rows, wiring, text = null) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(markup);
  if (text) {
    const walker = document.createTreeWalker(tpl.content, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement?.closest('script, style')) continue;
      if (/\{[^{}|]+\|[^{}]+\}|\[\[C\d+\]\]/.test(n.nodeValue)) n.nodeValue = text(n.nodeValue);
    }
  }
  const div = document.createElement('div');
  div.appendChild(tpl.content.cloneNode(true));
  return { html: div.innerHTML, problems: [] };
}
