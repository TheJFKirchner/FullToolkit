// Dev page only: answers /__dev/card?id=<section id> with what the source card shows that the page cannot know itself,
// and works out each section's findings stamp for dev-checked.json (stamps(), used by Tools/devedit.mjs).
// Reads: the section files, Data/Current/manifest.json and the input files' dates, the project's results log (found by
// walking up to its CLAUDE.md), the design library's item names (summary sections).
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

/** results.md beside the plan (period ''), else the latest versions/<period>/results.md: { file, period } */
function resultsLog(project) {
  if (!project) return null;
  const own = path.join(project, 'results.md');
  if (fs.existsSync(own)) return { file: own, period: '' };
  const dir = path.join(project, 'versions');
  const periods = fs.existsSync(dir) ? fs.readdirSync(dir).filter((p) => fs.existsSync(path.join(dir, p, 'results.md'))).sort() : [];
  return periods.length ? { file: path.join(dir, periods.at(-1), 'results.md'), period: periods.at(-1) } : null;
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

/** The results log's rows for this dashboard: { piece: { id: [{ n, finding }] }, whole: [{ n, finding }], period }.
 *  A row is tied only through its Source cell: it names the dashboard by its folder as the project sees it (`dashboard`,
 *  `dashboards/claims`), and a section by its id or file (`s2_paid_by_month`, `s2_paid_by_month.jsx`); naming no section,
 *  it is the whole dashboard's. A row whose Finding begins `Checks finding N` is also tied wherever row N is. */
export function findings() {
  const project = projectFolder();
  const log = resultsLog(project);
  const text = log && read(log.file);
  const out = { piece: {}, whole: [], period: log?.period ?? '' };
  if (!text) return out;
  const folder = path.relative(project, ROOT).split(path.sep).join('/') || path.basename(ROOT);
  const names = new RegExp(`(?:^|[\\s\`'"(\\[])(?:\\./)?${esc(folder)}(?=$|[\\s\`'")\\]/:,;])`, 'i');
  const ids = sectionIds();
  const tied = new Map();   // row number -> { ids, whole }, in row order (rows are append-only: N comes before its check)
  for (const r of rows(text)) {
    const t = { ids: new Set(), whole: false };
    if (names.test(r.source)) {
      const hit = ids.filter((id) => new RegExp(`(?<![\\w])${esc(id)}(?![\\w])`, 'i').test(r.source));
      if (hit.length) hit.forEach((id) => t.ids.add(id));
      else if (!/(?<![\w])s\d+_\w/i.test(r.source.replace(names, ' '))) t.whole = true;   // a section no longer here: nowhere
    }
    const of = tied.get(/^\W*checks finding\s+(\d+)/i.exec(r.finding)?.[1]);
    if (of) { of.ids.forEach((id) => t.ids.add(id)); t.whole ||= of.whole; }
    tied.set(r.n, t);
    const row = { n: r.n, finding: r.finding };
    for (const id of t.ids) (out.piece[id] ??= []).push(row);
    if (t.whole) out.whole.push(row);
  }
  return out;
}

/** Summary sections: those whose meta.use is a design-library item named `summary-...` (LY-10, LY-11, LY-12 today; the
 *  library is found through dashboard.config.json "library", else those three). Output-wide findings reset only them. */
export function summaryIds() {
  let lib = null;
  try { const c = readJsonFile(path.join(ROOT, 'dashboard.config.json')); if (c.library) lib = path.join(path.resolve(ROOT, c.library), 'items', 'layout'); } catch { /* no config */ }
  const files = lib && fs.existsSync(lib) ? fs.readdirSync(lib) : null;
  const isSummary = (use) => (files ? files.some((f) => f.startsWith(`${use}-summary-`)) : /^LY-1[0-2]$/.test(use));
  return sectionIds().filter((id) => {
    const use = /\buse\s*:\s*['"]([\w-]+)['"]/.exec(read(path.join(ROOT, 'Src', 'Sections', `${id}.jsx`)) ?? '')?.[1];
    return !!use && isSummary(use);
  });
}

/** FNV-1a, 8 hex: the same hash the page uses for a sentence's fingerprint */
const hash = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
};

/** Each section's findings stamp, keyed as dev-checked.json is: { "Src/Sections/<id>.jsx": "<8 hex>" }. A hash over the
 *  log's period and, in row order, each tied row's number and Finding words; the whole dashboard's rows count for the
 *  summary sections only. A section with no tied row is left out (its stamp is ""). */
export function stamps() {
  const f = findings();
  const summary = new Set(summaryIds());
  const out = {};
  for (const id of sectionIds()) {
    const tied = [...(f.piece[id] ?? []), ...(summary.has(id) ? f.whole : [])].sort((a, b) => Number(a.n) - Number(b.n));
    if (tied.length) out[`Src/Sections/${id}.jsx`] = hash([f.period, ...tied.map((r) => `${r.n}\t${r.finding}`)].join('\n'));
  }
  return out;
}

/** Each table's input file as its name and last-changed date: the manifest's source up to its first comma, looked for
 *  beside the project, the dashboard and its Pipeline folder. */
function inputFile(source, project) {
  const rel = String(source ?? '').split(',')[0].trim();
  if (!rel) return null;
  for (const base of [project, ROOT, path.join(ROOT, 'Pipeline')].filter(Boolean)) {
    try { const st = fs.statSync(path.resolve(base, rel)); if (st.isFile()) return { file: path.basename(rel), changed: localDate(st.mtime) }; } catch { /* not here */ }
  }
  return { file: path.basename(rel), changed: null };
}
const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function cardInfo(id) {
  let m = null;
  try { m = readJsonFile(path.join(ROOT, 'Data', 'Current', 'manifest.json')); } catch { /* no data loaded yet */ }
  const f = findings();
  const project = projectFolder();
  const inputs = Object.fromEntries(Object.entries(m?.tables ?? {}).map(([t, e]) => [t, inputFile(e?.source, project)]));
  // the section's visual script (the .visual.js its file imports) and the columns its header names
  let visual = null;
  let columns = null;
  try {
    const vf = /from\s+['"]\.\/([\w-]+\.visual(?:-\d+)?\.js)\?raw['"]/.exec(fs.readFileSync(path.join(ROOT, 'Src', 'Sections', `${id}.jsx`), 'utf8'))?.[1];
    if (vf) {
      visual = `Src/Sections/${vf}`;
      const head = fs.readFileSync(path.join(ROOT, visual), 'utf8').split(/\r?\n/);
      columns = head.map((l) => /^const\s+(?!file\b|format\b)(?![\w$]*_(?:file|format)\b)([\w$]+)\s*=\s*(\[[^\]]*\]|"[^"]*"|null)/.exec(l.trim())).filter(Boolean)
        .map((x) => `${x[1]} ${x[2].replace(/"/g, '')}`).join(', ') || null;
    }
  } catch { /* no section file */ }
  return { id, file: fs.existsSync(path.join(ROOT, 'Src', 'Sections', `${id}.jsx`)) ? `Src/Sections/${id}.jsx` : null, visual, columns,
    tables: m?.tables ?? {}, inputs, loaded: m?.generated_at ?? null, findings: f.piece[id] ?? [], dashboardFindings: f.whole };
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
