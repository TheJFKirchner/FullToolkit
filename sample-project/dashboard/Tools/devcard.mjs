// Dev page only: answers /__dev/card?id=<section id> with what the source card shows that the page cannot know itself.
// Reads: the section files, Data/Current/manifest.json and the input files' dates.
// Writes nothing. Used by vite.config.js with apply: 'serve', so a build (served or offline page) never has it.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJsonFile } from './py.mjs';

/** The project folder: the nearest folder above the dashboard holding a CLAUDE.md (null when none). */
export function projectFolder() {
  for (let d = path.dirname(ROOT); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'CLAUDE.md'))) return d;
    if (path.dirname(d) === d) return null;
  }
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
    tables: m?.tables ?? {}, inputs, loaded: m?.generated_at ?? null };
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
