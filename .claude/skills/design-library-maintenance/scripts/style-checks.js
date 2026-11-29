/**
 * Text and motion checks on an item's own styles, for build-index.js (messages and fixes: references/item-shape.md, section 4).
 * Looked at: <style id="item-css">, inline style="..." in the block, and for motion also the item's script and chart JSON.
 * - Text under 11px that is not uppercase (a rule with text-transform: uppercase may be smaller: a small-caps label).
 * - A line height under 1.25 on body text (not on headings, big figures of 20px or more, or single lines: white-space: nowrap).
 * - transition: all (name the properties that change).
 * - A bouncy easing: a cubic-bezier with a value above 1 or below 0, or a named back, elastic, bounce or spring easing.
 */

const strip = t => String(t || '').replace(/\/\*[\s\S]*?\*\//g, '');

/* The rules of a stylesheet as [{ sel, decl: { prop: value } }]; the innermost rules of @media blocks are found too. */
function rules(css) {
  const out = [];
  for (const m of strip(css).matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const decl = {};
    m[2].split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0) decl[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim(); });
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl });
  }
  return out;
}

/* A font size in px from font-size or the font shorthand (rem as 16px, pt as 4/3 px; em and % are relative, so unknown). */
const UNIT = { px: 1, rem: 16, pt: 4 / 3 };
function px(v) {
  const m = /(^|\s)(\d*\.?\d+)(px|rem|pt)\b/.exec(v || '');
  return m ? +m[2] * UNIT[m[3]] : null;
}
function sizeOf(d) {
  if (d['font-size'] != null) return px(d['font-size']);
  if (d.font != null) { const m = /(\d*\.?\d+)(px|rem|pt)\s*(\/|\s)/.exec(d.font + ' '); return m ? +m[1] * UNIT[m[2]] : null; }
  return null;
}
/* The line height as a multiple of the font size, when it can be told. */
function leading(d, size) {
  let v = d['line-height'];
  if (v == null && d.font) { const m = /\/\s*([\d.]+(?:px|%|em)?)/.exec(d.font); v = m && m[1]; }
  if (v == null || /normal|inherit|initial|var\(/.test(v)) return null;
  const m = /^(\d*\.?\d+)(px|%|em|rem|pt)?$/.exec(String(v).trim());
  if (!m) return null;
  if (!m[2] || m[2] === 'em') return +m[1];
  if (m[2] === '%') return +m[1] / 100;
  return size ? (+m[1] * UNIT[m[2]]) / size : null;
}

const NAMED_EASE = /\b(?:ease(?:In|Out|InOut)(?:Back|Elastic|Bounce)|(?:back|elastic|bounce)(?:In|Out|InOut)|spring\w*|bounce)\b/;
function bezier(text) {
  for (const m of String(text).matchAll(/cubic-bezier\(\s*([^)]*)\)/g)) {
    const v = m[1].split(',').map(Number);
    if (v.some(x => x > 1 || x < 0)) return m[0];
  }
  return null;
}

function styleProblems(itemText, block) {
  const out = [];
  const own = (itemText.match(/<style id="item-css">([\s\S]*?)<\/style>/) || [])[1] || '';
  const inline = [...String(block || '').matchAll(/\sstyle="([^"]*)"/g)].map(m => `inline { ${m[1]} }`).join('\n');
  const rs = rules(own + '\n' + inline);
  const small = [], tight = [];
  rs.forEach(({ sel, decl }) => {
    const size = sizeOf(decl);
    const upper = /uppercase/.test(decl['text-transform'] || '');
    if (size != null && size > 0 && size < 11 && !upper) small.push(`${sel} (${size}px)`);
    const lh = leading(decl, size);
    const heading = /(^|[\s,>+~])h[1-6]\b/i.test(sel) || (size != null && size >= 20) || /nowrap/.test(decl['white-space'] || '');
    if (lh != null && lh < 1.25 && !heading) tight.push(`${sel} (${+lh.toFixed(2)})`);
    const tr = [decl.transition, decl['transition-property']].filter(Boolean).join(', ');
    if (/(^|,)\s*all\b/.test(tr)) out.push(`transition: all in "${sel}"; name the properties that change (transition: background .12s, color .12s)`);
  });
  if (small.length) out.push(`text under 11px that is not uppercase: ${small.join(', ')}; make it 11px or more (only an uppercase label, text-transform: uppercase in the same rule, may be smaller)`);
  if (tight.length) out.push(`line height under 1.25 on body text: ${tight.join(', ')}; give it 1.25 or more (headings, figures of 20px or more and single lines with white-space: nowrap may be tighter)`);
  // motion: bouncy easings in the styles, the script and the chart options
  const js = strip((itemText.match(/<script id="item-js">([\s\S]*?)<\/script>/) || [])[1] || '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const bz = bezier(own + inline + js);
  if (bz) out.push(`bouncy easing ${bz.replace(/\s+/g, ' ')}: every value of a cubic-bezier stays between 0 and 1 (ease-out: cubic-bezier(.2, .7, .3, 1))`);
  const easings = [];
  for (const m of String(block || '').matchAll(/<script type="application\/json">([\s\S]*?)<\/script>/g)) {
    (function walk(o) { if (o && typeof o === 'object') Object.keys(o).forEach(k => { if (/easing/i.test(k) && typeof o[k] === 'string') easings.push(o[k]); else walk(o[k]); }); })((() => { try { return JSON.parse(m[1]); } catch (e) { return null; } })());
  }
  const named = easings.find(e => NAMED_EASE.test(e)) || (strip(own + inline).match(NAMED_EASE) || [])[0] || ([...js.matchAll(/(["'`])([^"'`\n]{1,40})\1/g)].map(m => m[2]).find(s => NAMED_EASE.test(s)));
  if (named) out.push(`bouncy easing "${named}": use an ease-out with no overshoot (cubicOut in chart options, ease-out in CSS)`);
  return out;
}

module.exports = { styleProblems, rules };
