// Prints the section registry (Src/Sections/index.js) as one JSON line: { sections: [{ meta, note, hasDefault,
// oldCommentary, words }], tabs } or { error }. Used by project.mjs, which runs it as its own process: loading JSX needs a
// Vite dev server, and that must not share a process with the export build (Vite would mark the build as dev).
//   node Tools/registry.mjs [--metrics <file.json>]   with { <section id>: metrics }, each section's words are worked
//   out from them (words: { title, note, text, problems }): its headline, its note and its text item, as the page
//   shows them with every filter at All.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { ROOT } from './py.mjs';

const at = process.argv.indexOf('--metrics');
const metricsFile = at >= 0 ? process.argv[at + 1] : null;
let all = {};
try {
  all = metricsFile && fs.existsSync(metricsFile) ? JSON.parse(fs.readFileSync(metricsFile, 'utf8')) : {};
} catch { /* no words then */ }

/** A section's words with these metrics, as the page shows them (Src/Components/SectionFrame.jsx, Item.jsx). */
function wordsOf(m, metrics, format) {
  const out = { title: null, note: null, text: null, problems: [] };
  const render = (t) => format.renderTemplate(String(t), metrics).segments.map((s) => s.text).join('');
  try {
    if (typeof m.headline === 'function') out.title = String(m.headline(metrics, {}) ?? '');
    else if (typeof m.headline === 'string') out.title = render(m.headline);
  } catch (e) {
    out.problems.push(`its headline failed: ${e.message}`);
  }
  try {
    if (typeof m.note === 'function') out.note = String(m.note(metrics, {}) ?? '');
    else if (typeof m.note === 'string') out.note = m.note;
  } catch (e) {
    out.problems.push(`its note failed: ${e.message}`);
  }
  try {
    if (typeof m.html === 'function') out.text = String(m.html(metrics) ?? '');
  } catch (e) {
    out.problems.push(`its text item failed: ${e.message}`);
  }
  return out;
}

let out;
const vite = await createServer({
  root: ROOT,
  configFile: path.join(ROOT, 'vite.config.js'),
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  // own dependency cache: sharing the running dashboard's (node_modules/.vite) would disturb it while it runs
  cacheDir: path.join(ROOT, 'node_modules', '.vite-scripts'),
});
try {
  globalThis.window ??= {};   // a section that draws a map imports its shapes file, which sets window.ItemMaps
  const mod = await vite.ssrLoadModule('/Src/Sections/index.js');
  const format = await vite.ssrLoadModule('/Src/Lib/format.js');
  const list = Array.isArray(mod.default) ? mod.default : null;
  out = {
    sections: list?.map((m) => ({
      meta: m?.meta ?? null,
      note: typeof m?.note === 'string' ? m.note : undefined,
      noteFunction: typeof m?.note === 'function',
      headline: typeof m?.headline,
      html: typeof m?.html,
      hasDefault: typeof m?.default === 'function',
      slots: m?.slots ?? null,
      format: m?.format ?? null,
      names: m?.names ?? null,
      oldCommentary: m?.commentary !== undefined,
      words: m?.meta?.id && all[m.meta.id] ? wordsOf(m, all[m.meta.id], format) : null,
    })) ?? null,
    tabs: mod.tabs ?? [],
  };
} catch (e) {
  out = { error: e.message };
} finally {
  await vite.close();
}
console.log(`\n${JSON.stringify(out)}`);
