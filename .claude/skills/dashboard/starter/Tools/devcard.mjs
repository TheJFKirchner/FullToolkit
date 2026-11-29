// Dev page only: answers /__dev/card?id=<section id> with what the source card shows that the page cannot know itself.
// Reads: the section file, Data/Current/manifest.json, the project's results log (found by walking up to its CLAUDE.md).
// Writes nothing. Used by vite.config.js with apply: 'serve', so a build (served or offline page) never has it.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJsonFile } from './py.mjs';

const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

/** The project folder: the nearest folder above the dashboard holding a CLAUDE.md (null when none). */
function projectFolder() {
  for (let d = path.dirname(ROOT); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'CLAUDE.md'))) return d;
    if (path.dirname(d) === d) return null;
  }
}

/** results.md beside the plan, else the latest versions/<period>/results.md */
function resultsLog(project) {
  if (!project) return null;
  const own = path.join(project, 'results.md');
  if (fs.existsSync(own)) return own;
  const dir = path.join(project, 'versions');
  const periods = fs.existsSync(dir) ? fs.readdirSync(dir).filter((p) => fs.existsSync(path.join(dir, p, 'results.md'))).sort() : [];
  return periods.length ? path.join(dir, periods.at(-1), 'results.md') : null;
}

/** Rows of the log's table: { n, finding, source }. Columns are found by their headings (# Finding ... Source). */
function rows(text) {
  const out = [];
  let cols = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) { cols = null; continue; }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (!cols) { cols = cells.map((c) => c.toLowerCase()); continue; }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    const at = (name) => cells[cols.indexOf(name)] ?? '';
    out.push({ n: at('#'), finding: at('finding'), source: at('source') });
  }
  return out;
}

/** A row is tied to a section only through its Source cell: it names this dashboard and the section's id or file. */
export function findingsFor(id) {
  const log = resultsLog(projectFolder());
  const text = log && read(log);
  if (!text) return [];
  const dash = path.basename(ROOT).toLowerCase();
  return rows(text)
    .filter((r) => { const s = r.source.toLowerCase(); return s.includes(dash) && (s.includes(id.toLowerCase())); })
    .map((r) => `finding ${r.n}: ${r.finding}`);
}

export function cardInfo(id) {
  let m = null;
  try { m = readJsonFile(path.join(ROOT, 'Data', 'Current', 'manifest.json')); } catch { /* no data loaded yet */ }
  return { id, file: fs.existsSync(path.join(ROOT, 'Src', 'Sections', `${id}.jsx`)) ? `Src/Sections/${id}.jsx` : null,
    tables: m?.tables ?? {}, loaded: m?.generated_at ?? null, findings: findingsFor(id) };
}

export function devCard() {
  return {
    name: 'dev-card',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev/card', (req, res) => {
        const id = new URL(req.url, 'http://x').searchParams.get('id') ?? '';
        res.setHeader('content-type', 'application/json');
        try {
          res.end(JSON.stringify(/^[\w-]+$/.test(id) ? cardInfo(id) : {}));
        } catch (e) {
          res.end(JSON.stringify({ error: e.message }));
        }
      });
    },
  };
}
