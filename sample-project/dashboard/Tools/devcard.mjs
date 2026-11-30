// Dev page only: answers /__dev/card?id=<section id> with what the source card shows that the page cannot know itself.
// Reads: the section file, Data/Current/manifest.json, the project's results log (found by walking up to its CLAUDE.md).
// Writes nothing. Used by vite.config.js with apply: 'serve', so a build (served or offline page) never has it.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJsonFile } from './py.mjs';

const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

/** The project folder: the nearest folder above the dashboard holding a CLAUDE.md (null when none). */
export function projectFolder() {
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

/** Rows of the log's tables that have Finding and Source columns: { n, finding, source }. A pipe written \| stays in its cell. */
function rows(text) {
  const out = [];
  let cols = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) { cols = null; continue; }
    const cells = line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
    if (!cols) { cols = cells.map((c) => c.toLowerCase()); continue; }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    if (!cols.includes('finding') || !cols.includes('source')) continue;
    const at = (name) => cells[cols.indexOf(name)] ?? '';
    out.push({ n: at('#'), finding: at('finding'), source: at('source') });
  }
  return out;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The dashboard's sections: their ids, from the section files' names. */
const sectionIds = () => {
  try { return fs.readdirSync(path.join(ROOT, 'Src', 'Sections')).filter((f) => /^s\d+_.*\.jsx$/.test(f)).map((f) => f.slice(0, -4)); } catch { return []; }
};

/** The results log's rows for this dashboard: { piece: { id: [line] }, whole: [line] }. A row is tied only through its
 *  Source cell: it names the dashboard by its folder as the project sees it (`dashboard`, `dashboards/claims`), and a
 *  section by its id or file (`s2_paid_by_month`, `s2_paid_by_month.jsx`); naming no section, it is the whole dashboard's. */
export function findings() {
  const project = projectFolder();
  const log = resultsLog(project);
  const text = log && read(log);
  const out = { piece: {}, whole: [] };
  if (!text) return out;
  const folder = path.relative(project, ROOT).split(path.sep).join('/') || path.basename(ROOT);
  const names = new RegExp(`(?:^|[\\s\`'"(\\[])(?:\\./)?${esc(folder)}(?=$|[\\s\`'")\\]/:,;])`, 'i');
  const ids = sectionIds();
  for (const r of rows(text)) {
    if (!names.test(r.source)) continue;
    const line = `finding ${r.n}: ${r.finding}`;
    const hit = ids.filter((id) => new RegExp(`(?<![\\w])${esc(id)}(?![\\w])`, 'i').test(r.source));
    if (hit.length) for (const id of hit) (out.piece[id] ??= []).push(line);
    else if (!/(?<![\w])s\d+_\w/i.test(r.source.replace(names, ' '))) out.whole.push(line);   // a section no longer here: nowhere
  }
  return out;
}

export function cardInfo(id) {
  let m = null;
  try { m = readJsonFile(path.join(ROOT, 'Data', 'Current', 'manifest.json')); } catch { /* no data loaded yet */ }
  const f = findings();
  return { id, file: fs.existsSync(path.join(ROOT, 'Src', 'Sections', `${id}.jsx`)) ? `Src/Sections/${id}.jsx` : null,
    tables: m?.tables ?? {}, loaded: m?.generated_at ?? null, findings: f.piece[id] ?? [], dashboardFindings: f.whole };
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
