// The library's piece folders (theme, shell, masthead, control, text box): what a tool copies from them.
// Reads design-library/items/<type folder>/<id>-<name>/ through the library's own `item.js files <id>`; writes nothing.
// Not run on its own.
import fs from 'node:fs';
import path from 'node:path';
import { itemJs, itemModule } from './library.mjs';
import { ROOT } from './py.mjs';
import { setMapLine } from './pagemap.mjs';

/** The files of a piece folder a project copies (all but item.md, sample.json, preview.html): [{ name, text }]. */
export function pieceFiles(lib, id, type) {
  const info = pieceInfo(lib, id, type);
  return itemJs(lib, ['files', id, '--json']).flatMap((rel) => oneFile({ name: path.basename(rel), text: fs.readFileSync(path.join(lib, rel), 'utf8').replace(/\r\n/g, '\n'), info }));
}

/** A control's or nav's one file (control.js, nav.js: export const html, export const css, then its script) as the files a
 *  dashboard copies: <piece>.html and .css (line 1 the copied-from note) and <piece>.js (the script). Any other file as it is. */
function oneFile(f) {
  const m = /^(control|nav)\.js$/.exec(f.name);
  if (!m) return [f];
  let js = f.text;
  const part = {};
  for (const k of ['html', 'css']) {
    const r = new RegExp('^export const ' + k + ' = `\\n?([\\s\\S]*?)`;[ \\t]*\\n(?:[ \\t]*\\n)?', 'm').exec(js);
    if (!r) return [f];
    part[k] = r[1];
    js = js.replace(r[0], '');
  }
  const note = js.split('\n')[0].replace(/^\/\/\s*/, '');
  return [{ ...f, name: `${m[1]}.html`, text: `<!-- ${note} -->\n${part.html}` }, { ...f, name: `${m[1]}.css`, text: `/* ${note} */\n${part.css}` }, { ...f, text: js }];
}

/** item.md of a piece as { id, type, name, h (every line), places: [{ name, optional, box }] }; stops when it is not that type. */
export function pieceInfo(lib, id, type) {
  const p = itemModule(lib).pieceOf(id);
  if (!p) throw new Error(`${id} is not in the library as a folder item`);
  if (type && p.h.type !== type) throw new Error(`${id} is a ${p.h.type}, not a ${type}`);
  return { id: p.h.id, type: p.h.type, name: p.h.name, h: p.h, places: p.places ?? [] };
}

/** A copied file as written: line 1 already says what it was copied from. A file already there with other text is
 *  kept as <file>.old.txt (the one before). Returns 'written', 'same' or 'replaced'. */
export function copyKeeping(dest, text) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const before = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8').replace(/\r\n/g, '\n') : null;
  if (before === text) return 'same';
  if (before !== null) fs.writeFileSync(`${dest}.old.txt`, before);
  fs.writeFileSync(dest, text);
  return before === null ? 'written' : 'replaced';
}

/** Copies font set `id` to Src/ and writes the map's "fonts" line; `from` ('theme') marks who chose it, null clears the mark.
 *  Returns { info, done }. */
export function applyFonts(lib, id, from = null) {
  const info = pieceInfo(lib, id, 'font-set');
  const done = [];
  for (const f of pieceFiles(lib, id, 'font-set')) {
    if (copyKeeping(path.join(ROOT, 'Src', f.name), f.text) !== 'same') done.push(`Src/${f.name}`);
  }
  setMapLine('fonts', 'Src/fonts.css');
  setMapLine('fonts_from', from);
  return { info, done };
}
