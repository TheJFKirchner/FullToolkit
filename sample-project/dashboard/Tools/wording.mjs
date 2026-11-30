// npm run wording (also run by npm run check). No server needed.
// Every word a reader sees in a section (its title or headline, note, basis line, the names of its columns and its
// text item), worked out under many filter choices (python Analysis/check.py --scenarios: nothing chosen, a spread of
// each filter's values, a "within" child with its parent, two values of a multi-select, each grain, a narrow range),
// checked against the shared wording list: the design library's support/wording.json (the folder named by "library"
// in dashboard.config.json), or Tools/wording.json, a built-in copy, when the library is not found. Then the page's
// CSS against the type floors. Prints one warning per offence, then a last line:
//   wording <section> [<filter choice>] <part>: <what is wrong> in "<the words>"
//   floors <file>: <selector>: <what is wrong>
//   wording OK: no offences (...)   or   wording: N offence(s) (...)
// Offences: a long dash; a listed phrase; a listed pattern ("not just X but Y"); a word that needs evidence
// ("significant") ; unfilled figures or template text ({metric|format}, undefined, NaN, n/a, [missing ...], ${...});
// a headline, note or text item that fails. Floors: mixed-case text under 11px; transition: all.
// All are warnings: the exit code is 0 unless the check itself could not run.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { ROOT, pythonCommand, readJsonFile } from './py.mjs';

// ---- the wording list: the library's, else the built-in copy
function wordingList() {
  const config = readJsonFile(path.join(ROOT, 'dashboard.config.json'));
  const lib = config.library ? path.resolve(ROOT, config.library) : null;
  const shared = lib ? path.join(lib, 'support', 'wording.json') : null;
  const file = shared && fs.existsSync(shared) ? shared : path.join(ROOT, 'Tools', 'wording.json');
  // a "\b" written in JSON with one backslash arrives as a backspace character: read it as the word boundary meant
  const raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const fix = (s) => String(s).replace(/\u0008/g, '\\b');
  const rx = (s, flags = 'i') => {
    try {
      return new RegExp(fix(s), flags);
    } catch {
      return null;
    }
  };
  return {
    from: file === shared ? 'the design library' : 'the built-in list (Tools/wording.json)',
    dashes: (raw.long_dashes ?? []).map(String),
    phrases: (raw.phrases ?? []).map((p) => [p, rx(`\\b${p}\\b`)]).filter(([, r]) => r),
    patterns: (raw.patterns ?? []).map((p) => [p.name ?? p.pattern, rx(p.pattern)]).filter(([, r]) => r),
    evidence: (raw.needs_evidence ?? []).map((p) => [p, rx(`\\b${p}\\b`)]).filter(([, r]) => r),
    unfilled: [...(raw.unfilled ?? []).map((p) => rx(p, '')), /\bn\/a\b/, /\[missing/, /\[object/, /\$\{/, /\bnull\b/, /\bInfinity\b/].filter(Boolean),
  };
}
const LIST = wordingList();

// ---- the words, from the sections themselves (loaded the way the page loads them)
const vite = await createServer({
  root: ROOT, configFile: path.join(ROOT, 'vite.config.js'), logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null }, cacheDir: path.join(ROOT, 'node_modules', '.vite-scripts'),
});
let sections;
let format;
try {
  globalThis.window ??= {};   // a section that draws a map imports its shapes file, which sets window.ItemMaps
  sections = (await vite.ssrLoadModule('/Src/Sections/index.js')).default ?? [];
  format = await vite.ssrLoadModule('/Src/Lib/format.js');
} catch (e) {
  console.log(`wording: could not load the sections: ${e.message}`);
  await vite.close();
  process.exit(1);
}
await vite.close();

// ---- the numbers, under every filter choice
const r = spawnSync(pythonCommand(), [path.join('Analysis', 'check.py'), '--scenarios'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
let scenarios;
try {
  ({ scenarios } = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))));
} catch {
  console.log(`wording: python Analysis/check.py --scenarios failed: ${((r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' | ')) || 'no output'}`);
  process.exit(1);
}

const plain = (html) => String(html).replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<\/?(span|b|i|em|strong|a)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/&#183;/g, '·').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim();
const render = (t, m) => format.renderTemplate(String(t), m).segments.map((s) => s.text).join('');
const renderMd = (md, m) => format.renderNote(String(md), m).blocks
  .flatMap((b) => (b.type === 'list' ? b.items : [b.segments])).map((segs) => segs.map((s) => s.text).join('')).join(' | ');

function offences(text) {
  const out = [];
  const t = String(text ?? '');
  if (!t.trim()) return out;
  const dash = LIST.dashes.find((d) => t.includes(d));
  if (dash) out.push('a long dash');
  for (const [p, re] of LIST.phrases) if (re.test(t)) out.push(`the phrase "${p}"`);
  for (const [name, re] of LIST.patterns) if (re.test(t)) out.push(`a "${name}" construction`);
  for (const [p, re] of LIST.evidence) if (re.test(t)) out.push(`"${p}", which needs a test behind it (or plainer words)`);
  for (const re of LIST.unfilled) {
    const hit = re.exec(t);
    if (hit) {
      out.push(`unfilled text "${hit[0]}"`);
      break;
    }
  }
  return out;
}
const around = (t, n = 120) => (t.length > n ? `${t.slice(0, n)}...` : t);

const lines = [];
let texts = 0;
const seen = new Map();   // one line per section, part and offence: the first filter choice it shows in, and how many more
function look(id, label, part, text) {
  texts += 1;
  for (const o of offences(text)) {
    const key = `${id}|${part}|${o}`;
    if (seen.has(key)) {
      seen.get(key).more.add(label);
      continue;
    }
    const entry = { more: new Set(), line: `wording ${id} [${label}] ${part}: ${o} in "${around(String(text))}"` };
    seen.set(key, entry);
    lines.push(entry);
  }
}

for (const mod of sections) {
  const id = mod?.meta?.id;
  if (!id) continue;
  // words that do not change with the data
  look(id, 'any', 'title', mod.meta.title);
  for (const [c, n] of Object.entries(mod.names ?? {})) if (typeof n === 'string') look(id, 'any', `name of ${c}`, n);
  for (const s of scenarios) {
    const m = s.cards?.[id];
    if (!m) continue;
    if (m.error) {
      if (!m.noData) lines.push(`wording ${id} [${s.label}] its numbers failed: ${m.error}`);
      continue;
    }
    const parts = [];
    const tryPart = (part, fn) => {
      try {
        const v = fn();
        if (v !== null && v !== undefined) parts.push([part, v]);
      } catch (e) {
        lines.push(`wording ${id} [${s.label}] its ${part} failed: ${e.message}`);
      }
    };
    if (typeof mod.headline === 'function') tryPart('headline', () => String(mod.headline(m, s.filters ?? {})));
    else if (typeof mod.headline === 'string') tryPart('headline', () => render(mod.headline, m));
    if (typeof mod.note === 'function') tryPart('note', () => renderMd(mod.note(m, s.filters ?? {}) ?? '', m));
    else if (typeof mod.note === 'string' && mod.note.trim()) tryPart('note', () => renderMd(mod.note, m));
    if (typeof mod.basis === 'string') tryPart('basis', () => render(mod.basis, m));
    if (typeof mod.html === 'function') tryPart('text item', () => plain(render(mod.html(m), m)));
    for (const [part, text] of parts) look(id, s.label, part, text);
  }
}

// ---- the type floors, in every stylesheet the page loads and every section's, shell's and control's own CSS
const floors = [];
const sources = ['Src/styles.css', 'Src/host.css', 'Src/frame.css', 'Src/custom.css']
  .filter((f) => fs.existsSync(path.join(ROOT, f))).map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);
for (const dir of ['Src/Sections', 'Src/Shell', 'Src/Controls/Library']) {
  if (!fs.existsSync(path.join(ROOT, dir))) continue;
  for (const f of fs.readdirSync(path.join(ROOT, dir)).filter((x) => x.endsWith('.jsx') && !x.includes('.edited-'))) {
    const src = fs.readFileSync(path.join(ROOT, dir, f), 'utf8');
    const css = [...src.matchAll(/(?:const|export const) css = `([\s\S]*?)`/g)].map((x) => x[1]).join('\n');
    if (css) sources.push([`${dir}/${f}`, css]);
  }
}
for (const [file, css] of sources) {
  for (const block of css.replace(/\/\*[\s\S]*?\*\//g, '').split('}')) {
    const [sel, decl] = block.split('{').map((x) => x?.trim() ?? '');
    if (!decl) continue;
    const at = sel.split('\n').at(-1).trim();
    if (/transition\s*:\s*all\b/.test(decl)) floors.push(`floors ${file}: ${at}: transition: all (name the properties that change)`);
    const size = /(?:^|;)\s*font-size\s*:\s*([\d.]+)px/.exec(decl) ?? /(?:^|;)\s*font\s*:[^;]*?\s([\d.]+)px/.exec(decl);
    if (size && +size[1] < 11 && !/text-transform\s*:\s*uppercase/.test(decl)) floors.push(`floors ${file}: ${at}: ${size[1]}px text that is not all capitals (11px at least)`);
  }
}

for (const l of lines) console.log(typeof l === 'string' ? l : `${l.line}${l.more.size ? ` (and under ${l.more.size} more filter choice${l.more.size > 1 ? 's' : ''})` : ''}`);
for (const l of floors) console.log(l);
const total = lines.length + floors.length;
const tail = `${texts} texts from ${sections.length} sections in ${scenarios.length} filter choices, list from ${LIST.from}; ${sources.length} stylesheets`;
console.log(total ? `wording: ${lines.length} wording offence(s), ${floors.length} floor offence(s) (${tail})` : `wording OK: no offences (${tail})`);
