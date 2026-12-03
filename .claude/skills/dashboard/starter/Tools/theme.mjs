// npm run theme -- TH-02 [--no-fonts] [--library <folder>]
// Copies the library theme's folder files (theme.css; a theme with its own font also theme-fonts.css and the licence) to
// the file the page map's "theme" line names (Src/theme.css), the one before kept as <file>.old.txt; edit freely afterwards.
// A theme whose item.md has a `fonts:` line also gets that font set (as npm run fonts does) unless --no-fonts, or the map's fonts
// were chosen with npm run fonts (the map's "fonts_from": "theme" marks a pairing, which a new theme replaces). Does not touch the page's shared files (npm run update-library does). Without an id: lists the library's themes.
import fs from 'node:fs';
import path from 'node:path';
import { findLibrary, notifyOlder, writeTheme } from './library.mjs';
import { applyFonts, pieceInfo } from './pieces.mjs';
import { readMap } from './pagemap.mjs';

const argv = process.argv.slice(2);
const at = argv.indexOf('--library');
const given = at >= 0 ? argv[at + 1] : null;
const id = argv.find((a, i) => /^TH-\d\d$/i.test(a) && argv[i - 1] !== '--library')?.toUpperCase();
const lib = findLibrary(given);
if (!id) {
  const list = path.join(lib, 'support', 'index', 'themes.md');
  console.log(fs.existsSync(list) ? fs.readFileSync(list, 'utf8').split('\n').filter((l) => l.startsWith('- TH')).join('\n') : 'Give a theme id, e.g. npm run theme -- TH-02');
  process.exit(id === undefined && argv.length ? 1 : 0);
}
const th = writeTheme(lib, id);
console.log(`theme: ${th.id} ${th.name} (${th.done.join(', ') || 'unchanged'}). A running npm run dev picks it up at once.`);
if (!argv.includes('--no-fonts')) {
  const fs_ = pieceInfo(lib, id, 'theme').h.fonts;
  if (fs_ && /^FS-\d\d$/i.test(String(fs_).trim())) {
    const fid = String(fs_).trim().toUpperCase();
    const map = readMap().map ?? {};
    if (!map.fonts || map.fonts_from === 'theme') {
      const r = applyFonts(lib, fid, 'theme');
      console.log(`fonts: ${r.info.id} ${r.info.name}, this theme's pairing (${r.done.join(', ') || 'unchanged'}). Another: npm run fonts -- <FS id>; take the "fonts" line out of page-map.json for the theme's own fonts, or run theme with --no-fonts.`);
    } else console.log(`fonts: kept the ones you chose; ${id} pairs with ${fid} (npm run fonts -- ${fid}).`);
  }
}
notifyOlder(lib);
