// npm run theme -- TH-02 [--library <folder>]
// Copies the library theme's folder files (theme.css; a theme with its own font also theme-fonts.css and the licence) to
// the file the page map's "theme" line names (Src/theme.css), the one before kept as <file>.old.txt; edit freely afterwards. Also refreshes the page files from the library (host.css,
// host-runtime.js), as npm run library -- refresh does. Without an id: lists the library's themes.
import fs from 'node:fs';
import path from 'node:path';
import { findLibrary, refreshHost, writeTheme } from './library.mjs';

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
const fresh = refreshHost(lib);
if (fresh.length) console.log(`  page files refreshed from the library: ${fresh.join(', ')}`);
