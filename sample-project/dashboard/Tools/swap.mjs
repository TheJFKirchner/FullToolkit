// npm run swap -- <section id> <library id> [--spot chart-2] [--slot <slot>=<column>[,<column>]] ... [--library <folder>]
// Replaces a section's visual with another library visual item (item.js script <new> --from <old>): the new script
// keeps the old one's file and carries every slot (and its format) the new item also has; it asks only for the new
// item's other slots (--slot, else a MANUAL line). The old script is kept as <name>.visual.old.txt (check names it
// until it is deleted). The section file's meta.use and its <Item use> follow, with the new item's own CSS, script and
// key. --spot chart-2 (or note): the section's second box, sN_<name>.visual-2.js.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, pythonCommand } from './py.mjs';
import { findLibrary, notifyOlder, itemJs } from './library.mjs';

const SECTIONS = path.join(ROOT, 'Src', 'Sections');
const argv = process.argv.slice(2);
const cols = [];
const pos = [];
const opts = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { pos.push(a); continue; }
  const [k, inline] = a.slice(2).split(/=(.*)/s, 2);
  const v = inline ?? (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : 'true');
  if (k === 'slot') cols.push(v);
  else opts[k] = v;
}
const stop = (msg) => { console.log(`swap: ${msg} (nothing was written)`); process.exit(1); };
if (pos.length < 2) stop('npm run swap -- <section id> <library id> [--spot chart-2] [--slot <slot>=<column>] ...');

const ids = fs.readdirSync(SECTIONS).filter((f) => /^s\d+_[a-z0-9_]+\.jsx$/.test(f)).map((f) => f.slice(0, -4));
const want = pos[0];
const sid = ids.find((x) => x === want) ?? (ids.filter((x) => x.startsWith(`${want}_`) || x.replace(/^s\d+_/, '') === want).length === 1 ? ids.find((x) => x.startsWith(`${want}_`) || x.replace(/^s\d+_/, '') === want) : null);
if (!sid) stop(`no section "${want}" (sections: ${ids.join(', ')})`);
const id = pos[1].toUpperCase();
if (!/^(CT|TB|HC|LY)-\d\d$/.test(id)) stop(`"${pos[1]}" is not a library visual id (CT-34, TB-09, HC-15, LY-14 ...)`);
const spot = opts.spot && opts.spot !== 'true' ? String(opts.spot) : 'chart';
const n = spot === 'chart' ? '' : /-(\d+)$/.exec(spot)?.[1] ?? (spot === 'note' ? '2' : null);
if (n === null) stop(`--spot ${spot}: chart, chart-2, note ...`);
const vname = `${sid}.visual${n ? `-${n}` : ''}.js`;
const vfile = path.join(SECTIONS, vname);
const oldFile = vfile.replace(/\.js$/, '.old.txt');
if (!fs.existsSync(vfile)) stop(`Src/Sections/${vname} not found`);
if (fs.existsSync(oldFile)) stop(`Src/Sections/${path.basename(oldFile)} is still there (the visual before an earlier swap or convert); redo its hand edits, delete it, then swap`);

// the section's rows with every filter at All, for the column check and the format guess
const shown = spawnSync(pythonCommand(), [path.join('Analysis', 'check.py'), '--show', sid], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
let rows = null;
try { rows = JSON.parse(shown.stdout).data?.rows ?? null; } catch { rows = null; }
const lib = findLibrary(opts.library && opts.library !== 'true' ? opts.library : null);
notifyOlder(lib);
const tmp = path.join(ROOT, 'Data', `.rows-${sid}.json`);
const args = ['script', id, '--from', vfile, '--file', sid, ...cols.flatMap((c) => ['--col', c])];
if (Array.isArray(rows)) {
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(rows));
  args.push('--data', tmp);
}
const r = spawnSync(process.execPath, [path.join('support', 'item.js'), ...args, '--json'], { cwd: lib, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
fs.rmSync(tmp, { force: true });
let made;
try { made = JSON.parse(r.stdout); } catch { made = null; }
if (!made?.script) {
  const said = (r.stderr || r.stdout || 'no output').trim().split('\n');
  const stopLine = said.find((l) => /^STOP:/.test(l));
  if (stopLine) { console.log(`${stopLine} (nothing was written)`); process.exit(1); }
  stop(`the library said: ${said.slice(-2).join(' | ')}`);
}
const it = itemJs(lib, [id, '--json'])[0] ?? {};

// the section file: meta.use, the <Item use> of the box that imports this script, and the item's own js, key (its css lives in the .visual.js; an old const css in the .jsx is removed)
const jsxFile = path.join(SECTIONS, `${sid}.jsx`);
const before = fs.readFileSync(jsxFile, 'utf8');
const eol = before.includes('\r\n') ? '\r\n' : '\n';
let src = before.replace(/\r\n/g, '\n');
const varName = new RegExp(`import\\s+(\\w+)\\s+from\\s+['"]\\./${vname.replace(/\./g, '\\.')}\\?raw['"]`).exec(src)?.[1];
if (!varName) stop(`Src/Sections/${sid}.jsx does not import ./${vname}`);
const tagRe = new RegExp(`<Item\\b[^>]*\\bscript=\\{${varName}\\}[^>]*/>`);
const tag = tagRe.exec(src)?.[0];
if (!tag) stop(`Src/Sections/${sid}.jsx has no <Item script={${varName}} />`);
const oldId = /\buse="([^"]+)"/.exec(tag)?.[1] ?? null;
let newTag = /\buse="[^"]*"/.test(tag) ? tag.replace(/\buse="[^"]*"/, `use="${id}"`) : tag.replace(/^<Item\b/, `<Item use="${id}"`);
const notes = [];
const tl = (s) => `\`${String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``;
if (!n) {   // the section's own visual: its meta.use, and the item's own parts (css, js, key)
  if (!/^LY-15$/.test(/\buse:\s*'([^']+)'/.exec(src)?.[1] ?? '')) src = src.replace(/(\buse:\s*)'[^']*'/, `$1'${id}'`);
  const key = it.key ? (/<div class="key"[^>]*>([\s\S]*)<\/div>\s*$/.exec(String(it.key).trim())?.[1] ?? String(it.key)).trim() : null;
  for (const [name, prop, value] of [['css', 'css', /^export const css = `/m.test(made.script) ? null : it.css], ['js', 'js', it.js], ['keyHtml', 'keyHtml', key]]) {
    const re = new RegExp(`^const ${name} = \`(?:\\\\[\\s\\S]|[^\`\\\\])*\`;\\n`, 'm');
    const has = re.test(src);
    if (value) {
      const line = `const ${name} = ${tl(value)};\n`;
      src = has ? src.replace(re, () => line) : src.replace(/^export default function/m, () => `${line}\nexport default function`);
      if (!new RegExp(`\\b${prop}=\\{`).test(newTag)) newTag = newTag.replace(/\s*\/>$/, ` ${prop}={${name}} />`);
    } else if (has) {
      src = src.replace(re, '');
      newTag = newTag.replace(new RegExp(`\\s+${prop}=\\{${name}\\}`), '');
    }
  }
  if (it.basis && !/export const basis/.test(src)) notes.push(`${id}'s basis line: "${String(it.basis).replace(/<[^>]+>/g, '').trim()}"; add export const basis in ${sid}.jsx`);
}
src = src.replace(tag, () => newTag);
fs.copyFileSync(vfile, oldFile);
fs.writeFileSync(vfile, made.script);
fs.writeFileSync(jsxFile, src.replace(/\n/g, eol));

console.log(`swap: ${sid}: Src/Sections/${vname} is now ${id} ${it.name ?? ''} (was ${oldId ?? 'unknown'}); the old script is ${path.basename(oldFile)}`);
console.log('Its header:');
for (const l of made.script.split('\n')) { if (/^(const |\/\/ data:)/.test(l)) console.log(`  ${l}`); else if (/^export default/.test(l)) break; }
for (const m of made.manual ?? []) console.log(`MANUAL: ${m} - edit Src/Sections/${vname} (the const's line); the rows need that column (meta x or y, or the analytic)`);
for (const i of made.info ?? []) console.log(`info: ${i}`);
for (const x of [...(made.notes ?? []), ...notes]) console.log(`note: ${x}`);
if (!Array.isArray(rows)) console.log(`info: the section's rows could not be worked out, so no column was checked (python Analysis/check.py --show ${sid})`);
console.log(`Next: redo any hand edits from ${path.basename(oldFile)}, delete it, npm run check.`);
