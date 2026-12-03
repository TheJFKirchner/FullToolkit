// Copies a library motion (MO-nn) into the dashboard as Src/Motion/<name>.js, once per motion.
// Reads the library's items/motion/<id>-*/ (item.md, motion.js); writes Src/Motion/<name>.js. Run: npm run motion -- MO-02
// Then one line in page-map.json: "motion": { "<section id>": "grow" } or { "<section id>": { "kind": "focus", "on": "West" } }.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './py.mjs';
import { findLibrary, notifyOlder } from './library.mjs';

const argv = process.argv.slice(2);
const at = argv.indexOf('--library');
const id = argv.find((a, i) => /^MO-\d\d$/.test(a) && argv[i - 1] !== '--library');
if (!id) {
  console.log('npm run motion -- <MO id> [--library <folder>]   copies that motion into Src/Motion/<name>.js; then add "motion": { "<section id>": "<name>" } to page-map.json (MO-01 draw-in, MO-02 grow, MO-03 count-up, MO-04 focus)');
  process.exit(1);
}
const lib = findLibrary(at >= 0 ? argv[at + 1] : null);
notifyOlder(lib);
const root = path.join(lib, 'items', 'motion');
const dir = fs.existsSync(root) ? fs.readdirSync(root).find((d) => d.startsWith(`${id}-`)) : null;
if (!dir) { console.log(`${id} is not in the library (items/motion)`); process.exit(1); }
const name = /^name:[ \t]*(\S+)/m.exec(fs.readFileSync(path.join(root, dir, 'item.md'), 'utf8'))?.[1];
if (!name) { console.log(`${id}: item.md has no name line`); process.exit(1); }
const text = fs.readFileSync(path.join(root, dir, 'motion.js'), 'utf8');
const dest = path.join(ROOT, 'Src', 'Motion', `${name}.js`);
const before = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8') : null;
fs.mkdirSync(path.dirname(dest), { recursive: true });
if (before !== text) fs.writeFileSync(dest, text);
console.log(`Src/Motion/${name}.js: ${before === null ? 'written' : before === text ? 'unchanged' : 'updated'}`);
console.log(`next: in page-map.json add  "motion": { "<section id>": "${name}" }  (a section the dashboard already has; the motion plays once as it comes into view)`);
