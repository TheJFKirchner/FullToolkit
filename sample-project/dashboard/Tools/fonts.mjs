// npm run fonts -- FS-03 [--library <folder>]
// Copies the library font set's files (fonts.css, a licence file) to Src/ and writes the page map's "fonts" line (and clears "fonts_from") (Src/fonts.css).
// The page loads it after the theme, so it wins. The one before is kept as <file>.old.txt. Edit freely afterwards.
import { findLibrary, notifyOlder } from './library.mjs';
import { applyFonts } from './pieces.mjs';

const argv = process.argv.slice(2);
const at = argv.indexOf('--library');
const lib = findLibrary(at >= 0 ? argv[at + 1] : null);
notifyOlder(lib);
const id = argv.find((a, i) => /^FS-\d\d$/i.test(a) && argv[i - 1] !== '--library')?.toUpperCase();
if (!id) { console.log('Give a font set id, e.g. npm run fonts -- FS-03'); process.exit(1); }
const { info, done } = applyFonts(lib, id);
console.log(`fonts: ${info.id} ${info.name} (${done.join(', ') || 'unchanged'}). Loaded after the theme.`);
