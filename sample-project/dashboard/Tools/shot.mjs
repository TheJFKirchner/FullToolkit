// npm run shot -- [tab or section id] [out.png] [filter=value ...] [--dev]
// --dev: the dev view (address ending ?dev=1): labels and marks; also prints the corner's counts ("green": all checked).
// A screenshot of the dashboard, e.g. npm run shot -- costs costs-west.png region=West, or of one section alone:
// npm run shot -- s8_paid_by_month s8.png
// Uses the running npm run dev, or starts its own and stops it afterwards (no npm run stop needed). Drives a headless
// Chrome (or Edge) over the DevTools protocol (Tools/cdp.mjs), waits until no section says Loading, crops to the
// page's height, and prints the file's path, then one "check" line per layout fault the page found (text cut off,
// overlapping or hidden): the section's visual file, the element, and the one setting to change with a value to try;
// then one "check" line per check of a visual script (the runtime's data-checks on each box).
// Then the page errors: every console error, uncaught exception and failed request while the page loaded. A picture
// with any page error is not clean (the last line says so, and the exit code is 2).
// Default file: <temporary folder>/dashboard-shots/<dashboard>/<tab>-<date-time>.png; a bare out.png also lands there. For looking, not kept.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './py.mjs';
import { browsers, connect, devPage, pageErrors, sleep, stopDev } from './cdp.mjs';

const SHOTS = path.join(os.tmpdir(), 'dashboard-shots', path.basename(ROOT));   // never kept with the dashboard
const args = process.argv.slice(2);
const filters = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split(/=(.*)/s).slice(0, 2)));
const dev = args.includes('--dev');
const out = args.find((a) => /\.png$/i.test(a));
const target = args.find((a) => !a.includes('=') && !a.startsWith('--') && a !== out) ?? null;
const only = target && /^s\d+_/.test(target) ? target : null; // a section id: that section alone
let tab = only ? null : target;

// the tab or section must exist: a wrong one would only give a useless picture
const indexSrc = fs.readFileSync(path.join(ROOT, 'Src', 'Sections', 'index.js'), 'utf8');
const sectionIds = [...indexSrc.matchAll(/import\s+\*\s+as\s+(s\d+_\w+)\s+from/g)].map((m) => m[1]);
const tabIds = [.../export\s+const\s+tabs\s*=\s*\[([\s\S]*?)\]/.exec(indexSrc)?.[1].matchAll(/id\s*:\s*['"]([^'"]+)['"]/g) ?? []].map((m) => m[1]);
if (only && !sectionIds.includes(only)) {
  console.log(`shot: no section ${only} (sections: ${sectionIds.join(', ') || 'none'})`);
  process.exit(1);
}
if (tab && !tabIds.length) {   // no tabs yet (or one page): the whole page
  console.log(`shot: no tabs yet, so the whole page${sectionIds.length ? '' : ' (no sections yet)'}`);
  tab = null;
}
if (tab && !tabIds.includes(tab)) {
  console.log(`shot: no tab or section "${tab}" (tabs: ${tabIds.join(', ') || 'none, one page'}; sections: ${sectionIds.join(', ')})`);
  process.exit(1);
}

const exes = browsers();
if (!exes.length) {
  console.log('shot: no Chrome or Edge found in the standard places or on the path');
  process.exit(1);
}
const { page, started } = await devPage();
if (!page) {
  stopDev(started);
  console.log('shot: npm run dev did not start; run it yourself to see why');
  process.exit(1);
}
if (started) console.log('shot: started npm run dev for this shot');

const hash = new URLSearchParams({ ...(only ? { only } : {}), ...(tab ? { tab } : {}), ...filters }).toString();
const url = `${page.replace(/\/$/, '/')}${dev ? '?dev=1' : ''}${hash ? `#${hash}` : ''}`;
// a bare file name goes in the temporary folder too; a path with a folder is used as given
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const file = path.resolve(out ? (/[\\/]/.test(out) ? out : path.join(SHOTS, out)) : path.join(SHOTS, `${target ?? 'page'}-${stamp}.png`));
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.rmSync(file, { force: true });

const width = 1280;
let faults = [];
let checks = [];
let errors = [];
let wrote = false;
let devLine = null;
for (const exe of exes) {
  let b = null;
  try {
    b = await connect(exe, width, 1800);
    await b.send('Page.navigate', { url });
    await b.settle();
    await sleep(900);   // charts draw and fit after the data arrives
    await b.settle();
    const h = Math.min(12000, Math.max(400, Number(await b.evaluate('Number(document.body.dataset.height) || Math.ceil(document.documentElement.scrollHeight)'))));
    await b.send('Emulation.setDeviceMetricsOverride', { width, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(500);
    await b.settle();
    const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    // faults the page found in library items (Src/Components/Item.jsx writes them on each section)
    faults = await b.evaluate(`[...document.querySelectorAll('section.section[data-faults]')].filter((s) => s.offsetParent !== null).map((s) => [s.id, s.dataset.faults])`);
    // the visual scripts' checks (host-runtime.js writes them on each box as data-checks)
    checks = await b.evaluate(`[...document.querySelectorAll('section.section [data-visual][data-checks]')].flatMap((x) => x.dataset.checks.split('\\n').map((c) => [x.closest('section.section').id, x.dataset.visualFile, c]))`);
    // the corner's switch and counts, a green count (every one checked) marked "green"
    if (dev) devLine = await b.evaluate(`[...(document.querySelector('[data-dv-corner]')?.children ?? [])].map((e) => e.textContent + (e.classList.contains('done') ? ' green' : '')).join(' | ')`);
    errors = b.errors;
    wrote = fs.existsSync(file);
  } catch (e) {
    console.log(`shot: ${path.basename(exe)} failed: ${e.message}`);
  } finally {
    await b?.close();
  }
  if (wrote) break;
}
stopDev(started);
console.log(wrote ? `shot: ${file} (${url})` : `shot: the browser wrote no file for ${url}`);
if (dev) console.log(devLine ? `dev: ${devLine}` : 'dev: the dev layer did not load (is this the npm run dev page?)');
for (const [sid, list] of faults) for (const line of list.split(' | ')) console.log(`check ${sid} (Src/Sections/${sid}.visual.js): ${line}`);
for (const [sid, f, c] of checks) console.log(/^warning: /.test(c) ? `warning ${sid} (Src/Sections/${f}): ${c.slice(9)}` : `check ${sid} (Src/Sections/${f}): ${c}`);   // a warning: information, never a fault
const pe = pageErrors(errors);
for (const line of pe.lines) console.log(line);
process.exit(!wrote ? 1 : pe.clean ? 0 : 2);
