// npm run reword: sets a section's words and units in one call: title, description, note, basis, caption, column
// names, axis names and number formats. Usage: npm run reword -- --help. Everything is checked first; on any fault nothing is written.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, pythonCommand } from './py.mjs';
import { parseRefs, ratioProblems, renderNote, renderTemplate } from '../Src/Lib/format.js';
import { FORMAT_NAMES, fmt, goodFormat } from '../Src/Lib/fill.js';

const SECTIONS = path.join(ROOT, 'Src', 'Sections');
const WORDS = ['title', 'description', 'note', 'basis', 'caption', 'x-axis', 'y-axis'];

function fail(msg) {
  console.log(`reword: ${msg} (nothing was changed)`);
  process.exit(1);
}

// ---- arguments
const argv = process.argv.slice(2);
const opts = {};
const nameArgs = [];
const formatArgs = [];
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) {
    positional.push(a);
    continue;
  }
  const [k, inline] = a.slice(2).split(/=(.*)/s, 2);
  const v = inline ?? (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : null);
  if (k === 'name') nameArgs.push(v);
  else if (k === 'format') formatArgs.push(v);
  else opts[k] = v;
}
const USAGE = `npm run reword -- SECTION [--title "..."] [--note "first bullet | second"] [--basis "..."] [--name "COLUMN=words"] ...

Sets a section's words in Src/Sections/SECTION.jsx, all in one call. SECTION is its id (npm run status lists them).

  --title "..."           the section's heading
  --description "..."     meta.description (8 to 10 words; status lists it)
  --note "a | b"          the text above the visual, one bullet per part; keep {metric|format} for live figures;
                          --note "" removes it
  --basis "..."           the line under the visual (a table's or tiles' source line)
  --caption "..."         the caption above a table
  --name "COLUMN=words"   what readers see for a column: legend, table heading, tile label, bar label. Repeat it.
                          COLUMN is a column of the section's rows, or a text value shown in them
  --x-axis "...", --y-axis "..."   a chart's axis names
  --format 'COLUMN=FORMAT'  how a figure prints: $short, $comma, $cents, short, comma, pct, .1%, month. Repeat it.
                          COLUMN is a column of the section's rows, a tile's row label, or * for the rest.
                          Single quotes, always: inside double quotes the shell swallows $short

An unknown section, option or column: an error, and nothing is changed. Prints what changed and what the note now says.`;
if (opts.help !== undefined || !positional.length) {
  console.log(USAGE);
  process.exit(opts.help !== undefined ? 0 : 1);
}

// ---- the section
const files = fs.existsSync(SECTIONS) ? fs.readdirSync(SECTIONS).filter((f) => /^s\d+_.*\.jsx$/.test(f)).map((f) => f.replace(/\.jsx$/, '')) : [];
const asked = positional[0].replace(/\.jsx$/, '');
const hits = files.filter((f) => f === asked || f.replace(/^s\d+_/, '') === asked);
if (hits.length !== 1) fail(`no section "${asked}" (sections: ${files.join(', ') || 'none'})`);
const id = hits[0];
const file = path.join(SECTIONS, `${id}.jsx`);
const original = fs.readFileSync(file, 'utf8');
const eol = original.includes('\r\n') ? '\r\n' : '\n';
let src = original.replace(/\r\n/g, '\n');
// a section drawn by a visual script: its column words, axis names, caption and formats live in that script
const visualFile = /from\s+['"]\.\/([\w-]+\.visual(?:-\d+)?\.js)\?raw['"]/.exec(src)?.[1];
if (visualFile) {
  const inScript = ['caption', 'x-axis', 'y-axis'].filter((k) => opts[k] !== undefined).map((k) => `--${k}`)
    .concat(nameArgs.length ? ['--name'] : [], formatArgs.length ? ['--format'] : []);
  if (inScript.length) fail(`${inScript.join(', ')}: edit Src/Sections/${visualFile} instead (column words: h.title(c) or your own text; formats: its format consts)`);
}

// ---- reading the file: where a value starts and ends (strings, comments and nesting skipped)
function skipString(s, i) {
  const quote = s[i];
  for (i += 1; i < s.length; i++) {
    if (s[i] === '\\') i += 1;
    else if (quote === '`' && s[i] === '$' && s[i + 1] === '{') i = balanced(s, i + 1) - 1;
    else if (s[i] === quote) return i + 1;
  }
  throw new Error('a string that never ends');
}
function skipOther(s, i) {   // the index after a string, comment or bracketed part starting at i; i itself when none does
  if ('\'"`'.includes(s[i])) return skipString(s, i);
  if (s[i] === '/' && s[i + 1] === '/') return s.indexOf('\n', i) < 0 ? s.length : s.indexOf('\n', i);
  if (s[i] === '/' && s[i + 1] === '*') return s.indexOf('*/', i) < 0 ? s.length : s.indexOf('*/', i) + 2;
  if ('{[('.includes(s[i])) return balanced(s, i);
  return i;
}
function balanced(s, i) {   // s[i] opens a bracket: the index after its closing one
  for (let j = i + 1; j < s.length; j++) {
    if ('}])'.includes(s[j])) return j + 1;
    const k = skipOther(s, j);
    if (k > j) j = k - 1;
  }
  throw new Error('a bracket that never closes');
}
/** A key of the object literal opening at `open`: { start, end } of its value, or null. */
function findKey(s, open, key) {
  const close = balanced(s, open) - 1;
  let atKey = true;
  for (let i = open + 1; i < close; i++) {
    if (/\s/.test(s[i])) continue;
    if (s[i] === '/' && '/*'.includes(s[i + 1])) {   // a comment
      i = skipOther(s, i) - 1;
      continue;
    }
    if (s[i] === ',') {
      atKey = true;
      continue;
    }
    const m = atKey ? /^(?:(['"])((?:(?!\1).)*)\1|([A-Za-z_$][\w$]*))\s*:\s*/.exec(s.slice(i, i + 300)) : null;
    atKey = false;
    if (m) {
      const start = i + m[0].length;
      let end = start;
      while (end < close && s[end] !== ',') end = Math.max(skipOther(s, end), end + 1);
      end = Math.min(end, close);
      if ((m[2] ?? m[3]) === key) return { start, end: start + s.slice(start, end).trimEnd().length };
      i = end - 1;
      continue;
    }
    i = Math.max(skipOther(s, i), i + 1) - 1;
  }
  return null;
}
/** `const NAME = <value>` (exported or not): { start, end } of the value, or null. */
function constant(s, name) {
  const m = new RegExp(`^(?:export\\s+)?const\\s+${name}\\s*=\\s*`, 'm').exec(s);
  if (!m) return null;
  const start = m.index + m[0].length;
  const end = skipOther(s, start);
  return end > start ? { start, end } : null;
}
const put = (s, at, text) => s.slice(0, at.start) + text + s.slice(at.end);
const q = (t) => `'${String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, ' ')}'`;
const tl = (t) => String(t).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const literal = (s, at) => {   // a data literal's value, or undefined when it is code
  try {
    return new Function(`return (${s.slice(at.start, at.end)});`)();   // eslint-disable-line no-new-func -- the section's own data
  } catch {
    return undefined;
  }
};

let meta;
let chart;
let html;
try {
  meta = constant(src, 'meta');
  chart = constant(src, 'chart');
  html = constant(src, 'html');
} catch (e) {
  fail(`could not read Src/Sections/${id}.jsx: ${e.message}`);
}
if (!meta || src[meta.start] !== '{') fail(`Src/Sections/${id}.jsx has no "export const meta = {"`);
const isChart = Boolean(chart) && src[chart.start] === '{';
const isHtml = Boolean(html) && src[html.start] === '`';
const inHtml = (cls) => (isHtml ? new RegExp(`(<p class="${cls}"[^>]*>)([\\s\\S]*?)(</p>)`).exec(src.slice(html.start, html.end)) : null);
const has = {
  title: Boolean(findKey(src, meta.start, 'title')),
  description: true,
  note: Boolean(constant(src, 'note')),
  basis: Boolean(constant(src, 'basis')) || Boolean(inHtml('lib-source')),
  caption: Boolean(inHtml('cap')),
  'x-axis': isChart && Boolean(findKey(src, chart.start, 'xAxis')),
  'y-axis': isChart && Boolean(findKey(src, chart.start, 'yAxis')),
  name: Boolean(constant(src, 'names')),
};
const available = `this section has: ${[...WORDS.filter((w) => has[w]).map((w) => `--${w}`), ...(has.name ? ['--name'] : []), '--format'].join(', ')}`;
for (const k of Object.keys(opts)) {
  if (!WORDS.includes(k)) fail(`no option --${k} (${available})`);
  if (opts[k] === null) fail(`--${k} needs its words, e.g. --${k} "..."`);
  if (!has[k]) fail(`${id} has no ${k} to set (${available})`);
  if (!opts[k].trim() && k !== 'note') fail(`--${k} is empty`);
}
if (!Object.keys(opts).length && !nameArgs.length && !formatArgs.length) fail(`nothing to change: give --title, --note, --basis, --name ... (${available})`);

// ---- the section's rows and metrics: which columns can be named, and what the note will say
const shown = spawnSync(pythonCommand(), [path.join('Analysis', 'check.py'), '--show', id], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
let result = null;
try {
  result = JSON.parse(shown.stdout);
} catch { /* no data yet, or Python did not run: the note is not checked against the metrics */ }
const rows = Array.isArray(result?.data?.rows) ? result.data.rows : [];
const metrics = result && !result.error ? result.metrics ?? {} : null;

// ---- names
const namesAt = constant(src, 'names');
const names = namesAt ? literal(src, namesAt) : null;
const slotsAt = constant(src, 'slots');
const slots = slotsAt ? literal(src, slotsAt) ?? {} : {};
const metaNow = literal(src, meta) ?? {};
const renames = [];
const known = new Set([
    ...Object.keys(names ?? {}),
    ...Object.values(slots).flat().filter((c) => typeof c === 'string' && c !== '*'),
    ...[metaNow.x, metaNow.by, ...[].concat(metaNow.y ?? []), ...[].concat(metaNow.keys ?? [])].filter((c) => typeof c === 'string'),
    ...rows.flatMap((r) => (r && typeof r === 'object' ? [...Object.keys(r), ...Object.values(r).filter((v) => typeof v === 'string')] : [])),
]);
const labels = () => [...new Set([...Object.keys(names ?? {}), ...rows.flatMap((r) => Object.keys(r ?? {}))])].join(', ') || 'none';
if (nameArgs.length) {
  if (!names || typeof names !== 'object') fail(`${id} has no "export const names = { ... }" to set (${available})`);
  for (const a of nameArgs) {
    const [k, v] = String(a ?? '').split(/=(.*)/s, 2);
    if (!k.trim() || v === undefined || !v.trim()) fail(`--name ${a ?? ''} is not COLUMN=words, e.g. --name "paid_amount=Paid cost"`);
    if (!known.has(k.trim())) fail(`no label "${k.trim()}" in ${id} (its labels: ${labels()}, or a text value shown in its rows)`);
    renames.push([k.trim(), v.trim()]);
  }
}

// ---- formats: each key a column or row label of this section, each value a known format
const formatAt = constant(src, 'format');
const formatNow = formatAt ? literal(src, formatAt) : {};
const reformats = [];
if (formatArgs.length) {
  if (!formatNow || typeof formatNow !== 'object') fail(`"format" in ${id} is written as code, not as { column: 'format' }; set it by hand`);
  for (const a of formatArgs) {
    const [k, v] = String(a ?? '').split(/=(.*)/s, 2).map((x) => (x ?? '').trim());
    const lost = /^(|comma|cents|,)$/.test(v) && !/[$]/.test(a ?? '') ? ' If you wrote $short or $cents in double quotes, the shell removed it: use single quotes.' : '';
    if (!k || !v) fail(`--format ${a ?? ''} is not COLUMN=FORMAT, e.g. --format 'paid_amount=$short'.${lost}`);
    if (k !== '*' && !known.has(k)) fail(`no column or label "${k}" in ${id} to format (its labels: ${labels()}, or a text value shown in its rows, or * for every other column)`);
    if (!goodFormat(v)) fail(`"${v}" is not a format (formats: ${FORMAT_NAMES.filter((f) => f.length > 2).join(', ')}, .1%, or a pattern like '{value} days')`);
    reformats.push([k, v]);
  }
}

// ---- the note and the basis: every {metric|format} must be one the section has
const noteLines = opts.note === undefined ? null : opts.note.split(/\s+\|\s+/).map((l) => l.trim().replace(/^-\s+/, '')).filter(Boolean);
const live = [...(noteLines ?? []), ...(opts.basis !== undefined ? [opts.basis] : []), ...(opts.caption !== undefined && isHtml ? [opts.caption] : [])];
for (const line of live) {
  for (const ref of parseRefs(line)) {
    if (!ref.inner.includes('|')) fail(`"${ref.raw}" in "${line}" has no format: write {metric|format}, e.g. {total|compact}`);
  }
  if (metrics) {
    const problems = renderTemplate(line, metrics).problems;
    if (problems.length) fail(`in "${line}": ${problems[0]}`);
  }
}

// ---- the edits, on a copy
const changed = [];
try {
  for (const k of ['title', 'description']) {
    if (opts[k] === undefined) continue;
    const at = findKey(src, meta.start, k);
    src = at ? put(src, at, q(opts[k])) : `${src.slice(0, meta.start + 1)} ${k}: ${q(opts[k])},${src.slice(meta.start + 1)}`;
    changed.push(k);
  }
  if (noteLines) {
    src = put(src, constant(src, 'note'), `\`${noteLines.length ? `\n${noteLines.map((l) => `- ${tl(l)}`).join('\n')}\n` : ''}\``);
    changed.push('note');
  }
  if (renames.length) {
    const next = { ...names, ...Object.fromEntries(renames) };
    const body = Object.entries(next).map(([k, v]) => `${/^[a-z_$][\w$]*$/i.test(k) ? k : q(k)}: ${typeof v === 'string' ? q(v) : JSON.stringify(v)}`).join(', ');
    src = put(src, constant(src, 'names'), `{ ${body} }`);
    changed.push(`${renames.length} name${renames.length > 1 ? 's' : ''}`);
  }
  if (reformats.length) {
    const next = { ...formatNow, ...Object.fromEntries(reformats) };
    const body = Object.entries(next).map(([k, v]) => `${/^[a-z_$][\w$]*$/i.test(k) ? k : q(k)}: ${typeof v === 'string' ? q(v) : JSON.stringify(v)}`).join(', ');
    const at = constant(src, 'format');
    if (at) src = put(src, at, `{ ${body} }`);
    else {   // no format yet: a new line under names (or slots, or meta)
      const after = constant(src, 'names') ?? constant(src, 'slots') ?? constant(src, 'meta');
      const nl = src.indexOf('\n', after.end);
      const cut = nl < 0 ? src.length : nl + 1;
      src = `${src.slice(0, cut)}export const format = { ${body} };\n${src.slice(cut)}`;
    }
    changed.push(`${reformats.length} format${reformats.length > 1 ? 's' : ''}`);
  }
  const setHtml = (cls, words) => {
    const at = constant(src, 'html');
    const block = src.slice(at.start, at.end).replace(new RegExp(`(<p class="${cls}"[^>]*>)([\\s\\S]*?)(</p>)`), (m, a, b, c) => a + tl(esc(words)) + c);
    src = put(src, at, block);
  };
  if (opts.basis !== undefined) {
    if (constant(src, 'basis')) src = put(src, constant(src, 'basis'), q(opts.basis));
    else setHtml('lib-source', opts.basis);
    changed.push('basis');
  }
  if (opts.caption !== undefined) {
    setHtml('cap', opts.caption);
    changed.push('caption');
  }
  for (const [k, key] of [['x-axis', 'xAxis'], ['y-axis', 'yAxis']]) {
    if (opts[k] === undefined) continue;
    const c = constant(src, 'chart');
    const axis = findKey(src, c.start, key);
    const open = src.indexOf('{', axis.start);
    if (open < 0 || open >= axis.end) fail(`${key} in ${id} is not written as an object; set its name by hand`);
    const name = findKey(src, open, 'name');
    if (name) src = put(src, name, JSON.stringify(opts[k]));
    else {   // a new axis name, placed as the library's charts place theirs, with room made for it
      const place = key === 'xAxis' ? 'nameLocation: "middle", nameGap: 52, nameTextStyle: { color: "var(--muted)", fontSize: 13 }'
        : 'nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" }';
      src = `${src.slice(0, open + 1)} name: ${JSON.stringify(opts[k])}, ${place},${src.slice(open + 1)}`;
      const grid = findKey(src, constant(src, 'chart').start, 'grid');
      const side = grid && src[grid.start] === '{' ? findKey(src, grid.start, key === 'xAxis' ? 'bottom' : 'top') : null;
      if (side && /^\d+$/.test(src.slice(side.start, side.end)) && Number(src.slice(side.start, side.end)) < 40) src = put(src, side, '40');
    }
    changed.push(k);
  }
} catch (e) {
  fail(`could not edit Src/Sections/${id}.jsx: ${e.message}; make this change by hand`);
}
if (src === original.replace(/\r\n/g, '\n')) {
  console.log(`reword: ${id} already reads that way; nothing to change`);
  process.exit(0);
}
fs.writeFileSync(file, src.replace(/\n/g, eol));

// ---- what changed, and what the note now says
const say = (s) => console.log(s);
say(`reword: ${id} (Src/Sections/${id}.jsx): ${changed.join(', ')} changed`);
if (opts.title !== undefined) say(`  title: ${opts.title}`);
for (const [k, v] of renames) say(`  name: ${k} shows as "${v}"`);
for (const [k, v] of reformats) {   // with a real figure from the section's rows, as readers will see it
  const row = rows.find((r) => r && typeof r === 'object' && (typeof r[k] === 'number' || (Object.values(r).includes(k) && Object.values(r).some((x) => typeof x === 'number'))));
  const sample = row ? (typeof row[k] === 'number' ? row[k] : Object.values(row).find((x) => typeof x === 'number')) : undefined;
  say(`  format: ${k} prints as ${v}${sample === undefined ? '' : ` (${sample} shows as "${fmt(sample, v)}")`}`);
}
const text = (t) => renderTemplate(t, metrics ?? {}).segments.map((s) => s.text).join('');
if (noteLines?.length && metrics) say(`  note says: ${renderNote(noteLines.map((l) => `- ${l}`).join('\n'), metrics).blocks.flatMap((b) => b.items ?? [b.segments]).map((s) => `- ${s.map((x) => x.text).join('')}`).join(' ')}`);
if (opts.basis !== undefined) say(`  basis says: ${metrics ? text(opts.basis) : opts.basis}`);
if (metrics) for (const line of live) for (const w of ratioProblems(line, metrics)) say(`  check: ${w}`);
if (!metrics && live.some((l) => parseRefs(l).length)) say(`  check: the figures in the words were not checked (${result?.error ?? 'the section\'s numbers did not run'}); run npm run check`);
