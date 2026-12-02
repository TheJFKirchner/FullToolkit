// npm run check (also runs first in npm run build). No server needed.
// First copies the library's current host-runtime.js and host.css in (Tools/library.mjs).
// Fails on: no page-map.json (npm run convert), a name in it with no file, a section listed twice, a filter file with
// no place in it, bad section meta, sections without an analytic, analytics that
// fail with every filter at "All", note refs that render as [missing: ...], sections that load data; an old-form
// section (npm run convert); a visual script whose file is not its section id, that names a second source, names a
// column its rows lack, or fails. Warns on every other check of the visual (run in Node on the rows at All).
// Warns on: analytics without a section, metrics null on unfiltered data, commentary ids not in commentary.json; a
// section with a chart, table or cards and no bullet beyond its title; a tab that does not open with a summary
// (LY-10, LY-11, LY-12); a chart drawing more than 20 bars or 8 lines with nothing chosen; and every offence
// npm run wording finds (long dashes, listed phrases and patterns, unfilled figures, the CSS floors), under many
// filter choices. Report files (Reports/*.json) are checked too, as warnings (export treats them as errors).
// --no-wording leaves the wording check out (faster).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadProject, printResults, readJson, validateProject, validateReport } from './project.mjs';
import { refreshFromLibrary } from './library.mjs';

refreshFromLibrary('check');   // the library's current host-runtime.js and host.css (one copy rule)
let p;
try {
  p = await loadProject();
} catch (e) {
  console.log(`ERROR could not load the sections (Src/Sections/index.js, page-map.json): ${e.message}`);
  console.log('check FAILED');
  process.exit(1);
}
const result = validateProject(p);

const reportsDir = path.join(ROOT, 'Reports');
const reports = fs.existsSync(reportsDir) ? fs.readdirSync(reportsDir).filter((f) => f.endsWith('.json')) : [];
for (const f of reports) {
  const name = f.replace(/\.json$/, '');
  let report;
  try {
    report = readJson(`Reports/${f}`);
  } catch (e) {
    result.errors.push(`report ${name}: ${e.message}`);
    continue;
  }
  const r = validateReport(name, report, p);
  result.warnings.push(...r.errors, ...r.warnings);
}

// the words a reader sees, under many filter choices (Tools/wording.mjs, its own process: it loads the sections too)
if (!process.argv.includes('--no-wording') && !result.errors.length) {
  const w = spawnSync(process.execPath, [path.join(ROOT, 'Tools', 'wording.mjs')], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const lines = (w.stdout ?? '').split(/\r?\n/);
  result.warnings.push(...lines.filter((l) => /^(wording|floors) /.test(l) && !/^wording OK/.test(l)));
  if (w.status !== 0 || !lines.some((l) => /^wording( OK|:)/.test(l))) result.warnings.push(`wording: the check did not finish: ${((w.stderr || w.stdout || '').trim().split('\n').slice(-2).join(' | ')) || 'no output'} (npm run wording to see)`);
}

printResults(result);
const cards = Object.values(p.cards).filter((c) => c.module).length;
if (result.errors.length) {
  console.log(`check FAILED: ${result.errors.length} error(s), ${result.warnings.length} warning(s)`);
  process.exit(1);
}
console.log(
  `check OK: ${p.registry.length} section(s), ${cards} analytic(s), ${Object.keys(p.manifest?.tables ?? {}).length} table(s), ` +
    `${reports.length} report(s), ${result.warnings.length} warning(s)`,
);
