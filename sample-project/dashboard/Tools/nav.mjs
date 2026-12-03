// Copies a nav piece (tabs across the top, or a rail down the side) into the dashboard.
// Reads the design library's NV piece; writes Src/Shell/nav.html and nav.css, and the map's "nav" and "nav_sits" lines.
// Run: npm run nav -- NV-01 [--library <folder>]   (no id: lists the library's navs). nav.js is not copied: the page draws the links itself.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from './py.mjs';
import { findLibrary, notifyOlder } from './library.mjs';
import { copyKeeping, pieceFiles, pieceInfo } from './pieces.mjs';
import { setMapLine } from './pagemap.mjs';

const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const opt = (argv, k) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };

/** Copies nav `id`'s html and css; writes the map's "nav" and "nav_sits". -> { sits, done: [files] } */
export function copyNav(lib, id) {
  const info = pieceInfo(lib, id, 'nav');
  const sits = String(info.h.sits ?? '').trim() === 'side' ? 'side' : 'top';
  const files = pieceFiles(lib, id, 'nav');
  const dir = path.join(ROOT, 'Src', 'Shell');
  const done = [];
  for (const name of ['nav.html', 'nav.css']) {
    const f = files.find((x) => x.name === name);
    if (f && copyKeeping(path.join(dir, name), f.text) !== 'same') done.push(rel(path.join(dir, name)));
  }
  if (!files.some((x) => x.name === 'nav.html')) throw new Error(`${id} has no nav.html`);
  if (!setMapLine('nav', 'Src/Shell/nav.html') || !setMapLine('nav_sits', sits)) throw new Error('no page-map.json');
  return { sits, done };
}

async function main() {
  const argv = process.argv.slice(2);
  const lib = findLibrary(opt(argv, 'library'));
  const id = argv.find((a, i) => /^NV-\d\d$/i.test(a) && argv[i - 1] !== '--library')?.toUpperCase();
  if (!id) { console.log('Give an id: npm run nav -- NV-01 (tabs across the top) or NV-02 (a rail down the side)'); return 1; }
  notifyOlder(lib);
  const r = copyNav(lib, id);
  console.log(`nav: ${id} sits ${r.sits} (${r.done.join(', ') || 'unchanged'}); the map's "nav" line names it. To go back to the plain tab row, delete the "nav" and "nav_sits" lines.`);
  return 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = await main(); } catch (e) { console.log(`nav: ${e.message}; nothing changed`); process.exitCode = 1; }
}
