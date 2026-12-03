// npm run card-frame -- CF-04 [--in <section id>] [--library <folder>]
// Copies the library card frame's frame.css to Src/card-frame.css and writes the page map's "card_frame" line; with
// --in, to Src/card-frame-<name>.css under "card_frames": { "<section id>": ... } (that section's cards only).
// The page puts the frame's name (read from the file's [data-card-frame="<name>"]) on each card's top-level .lib-card box (hero card or table).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './py.mjs';
import { findLibrary, notifyOlder, recordStandardCards } from './library.mjs';
import { copyKeeping, pieceFiles, pieceInfo } from './pieces.mjs';
import { setCardFrameIn, setMapLine } from './pagemap.mjs';

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const lib = findLibrary(opt('--library'));
notifyOlder(lib);
const id = argv.find((a, i) => /^CF-\d\d$/i.test(a) && !['--library', '--in'].includes(argv[i - 1]))?.toUpperCase();
if (!id) { console.log('Give a card frame id, e.g. npm run card-frame -- CF-04 [--in s1_summary]'); process.exit(1); }
const sec = opt('--in');
if (sec && !fs.existsSync(path.join(ROOT, 'Src', 'Sections', `${sec}.jsx`))) { console.log(`--in ${sec}: no such section (Src/Sections/${sec}.jsx)`); process.exit(1); }
const info = pieceInfo(lib, id, 'card-frame');
const css = pieceFiles(lib, id, 'card-frame').find((f) => f.name === 'frame.css');
if (!css) { console.log(`${id} has no frame.css`); process.exit(1); }
const name = /\[data-card-frame="([^"]+)"\]/.exec(css.text)?.[1];
if (!name) { console.log(`${id}'s frame.css has no [data-card-frame="<name>"] rule`); process.exit(1); }
const dest = sec ? `Src/card-frame-${name}.css` : 'Src/card-frame.css';
const r = copyKeeping(path.join(ROOT, dest), css.text);
if (sec) setCardFrameIn(sec, dest); else setMapLine('card_frame', dest);
console.log(`card-frame: ${info.id} ${info.name} (${dest} ${r})${sec ? ` for ${sec}` : ''}. Each hero card's and table's box carries data-card-frame="${name}".`);
for (const a of recordStandardCards(lib)) console.log(`card-frame: ${a}: that visual stays in the standard card (recorded in page-map.json card_frames as "standard")`);
