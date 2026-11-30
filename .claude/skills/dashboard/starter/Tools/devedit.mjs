// Dev page only: endpoints for checked marks (dev-checked.json), commentary edits (commentary.json) and copied references.
// Reads/writes: dev-checked.json and the commentary list of one item of commentary.json, in the dashboard folder; nothing else.
// Used by vite.config.js with apply: 'serve', so a build (served or offline page) never has it. Same-origin requests on localhost only.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJsonFile } from './py.mjs';
import { projectFolder } from './devcard.mjs';

const CHECKED = path.join(ROOT, 'dev-checked.json');
const COMMENTARY = path.join(ROOT, 'commentary.json');

const send = (res, code, body) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)); };

/** Refuse another machine, host or origin. A POST must carry its own origin and a JSON body (a plain form post cannot). */
const LOOPBACK = /^(?:127\.|::1$|::ffff:127\.)/;   // npm run dev -- --host opens the page to the network; these never are
function allowed(req, res, post) {
  if (!LOOPBACK.test(req.socket.remoteAddress ?? '')) { send(res, 403, { error: 'refused: not this machine' }); return false; }
  const host = req.headers.host ?? '';
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host.replace(/:\d+$/, ''))) { send(res, 403, { error: 'refused: not a local host' }); return false; }
  const origin = req.headers.origin;
  if (origin ? origin !== `http://${host}` : post) { send(res, 403, { error: 'refused: another origin' }); return false; }
  const site = req.headers['sec-fetch-site'];
  if (site && !['same-origin', 'none'].includes(site)) { send(res, 403, { error: 'refused: another origin' }); return false; }
  if (post && !/^application\/json/i.test(req.headers['content-type'] ?? '')) { send(res, 415, { error: 'refused: JSON only' }); return false; }
  return true;
}
const body = (req) => new Promise((resolve, reject) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 2e6) { reject(new Error('too large')); req.destroy(); } });
  req.on('end', () => { try { resolve(JSON.parse(s)); } catch { reject(new Error('not JSON')); } });
});

// ---- checked marks: { "Src/Sections/s1_paid_by_type.jsx": ["8-hex fingerprint", ...], "commentary.json#C1": [...] }, keyed by
// the piece's file, so a renumbered or renamed label keeps its checks. A file written with label keys (S1, C1) is read as
// the new keys; on the next write each old entry moves to its new key when its label still resolves to a file, else it is left.
// An entry goes only when the user unchecks it or (a commentary unit) its bullet is no longer in commentary.json: `live` from
// the page. A piece that is not in the current build keeps its entries.
const SECTION_KEY = /^Src\/Sections\/[^/]+\.jsx$/;
const COMMENTARY_KEY = /^commentary\.json#.+$/;
const OLD_KEY = /^[A-Za-z]{1,3}\d{0,4}$/;
const sectionFiles = () => { try { return fs.readdirSync(path.join(ROOT, 'Src', 'Sections')).filter((f) => f.endsWith('.jsx')).sort(); } catch { return []; } };
/** an old label key (S1, C1) -> the key of its file now, or null when it resolves to none */
function newKey(k) {
  const n = /^S(\d+)$/.exec(k)?.[1];
  if (n) { const f = sectionFiles().find((x) => Number(/^s(\d+)_/.exec(x)?.[1]) === Number(n)); return f ? `Src/Sections/${f}` : null; }
  if (/^C/.test(k) && fs.existsSync(COMMENTARY)) return `commentary.json#${k}`;
  return null;
}
function cleanChecked(o) {
  const merged = {};
  for (const k of Object.keys(o && typeof o === 'object' ? o : {})) {
    if (!Array.isArray(o[k])) continue;
    const key = SECTION_KEY.test(k) || COMMENTARY_KEY.test(k) ? k : OLD_KEY.test(k) ? (newKey(k) ?? k) : null;
    if (key) merged[key] = [...(merged[key] ?? []), ...o[k]];
  }
  const out = {};
  for (const k of Object.keys(merged).sort()) {
    const fps = [...new Set(merged[k].filter((f) => typeof f === 'string' && /^[0-9a-f]{8}$/.test(f)))].sort();
    if (fps.length) out[k] = fps;
  }
  return out;
}
const readChecked = () => { try { return cleanChecked(JSON.parse(fs.readFileSync(CHECKED, 'utf8'))); } catch { return {}; } };
/** One check or uncheck applied to the file as it is now (so two open pages never undo each other's checks). */
function toggleChecked({ key, fp, on, live }) {
  let o = {};
  try {   // a file damaged by hand or by a merge is never overwritten: the page says to fix or delete it
    const t = fs.existsSync(CHECKED) ? fs.readFileSync(CHECKED, 'utf8').trim() : '';
    const raw = t ? JSON.parse(t) : {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('not an object');
    o = cleanChecked(raw);
  } catch { return [409, { error: 'dev-checked.json is not as dev mode writes it (damaged by hand or by a merge?): fix it or delete it' }]; }
  if (typeof key === 'string' && (SECTION_KEY.test(key) || COMMENTARY_KEY.test(key)) && typeof fp === 'string') {
    const list = (o[key] ?? []).filter((f) => f !== fp);
    o[key] = on ? [...list, fp] : list;
  }
  if (live && typeof live === 'object') {
    for (const k of Object.keys(o)) {
      if (!COMMENTARY_KEY.test(k)) continue;
      const bullets = live[k.slice('commentary.json#'.length)];
      o[k] = o[k].filter((f) => Array.isArray(bullets) && bullets.includes(f));
    }
  }
  const next = cleanChecked(o);
  if (Object.keys(next).length || fs.existsSync(CHECKED)) fs.writeFileSync(CHECKED, `${JSON.stringify(next, null, 2)}\n`);
  return [200, next];
}

// ---- commentary.json: find the byte span of one item's "commentary" list, replace only that
function scan(text) {
  let i = 0;
  const ws = () => { while (i < text.length && /\s/.test(text[i])) i++; };
  const str = () => { i++; while (i < text.length && text[i] !== '"') { if (text[i] === '\\') i++; i++; } i++; };
  const val = () => {
    ws();
    const start = i;
    if (text[i] === '{') {
      i++; const members = []; ws();
      if (text[i] === '}') i++;
      else for (;;) { ws(); const ks = i; str(); const key = JSON.parse(text.slice(ks, i)); ws(); i++; members.push({ key, v: val() }); ws(); if (text[i] === ',') { i++; continue; } i++; break; }
      return { t: 'o', start, end: i, members };
    }
    if (text[i] === '[') {
      i++; const items = []; ws();
      if (text[i] === ']') i++;
      else for (;;) { items.push(val()); ws(); if (text[i] === ',') { i++; continue; } i++; break; }
      return { t: 'a', start, end: i, items };
    }
    if (text[i] === '"') { str(); return { t: 's', start, end: i }; }
    while (i < text.length && !/[,\]}\s]/.test(text[i])) i++;
    return { t: 'p', start, end: i };
  };
  return val();
}
const setOnly = (f) => JSON.stringify(Object.entries(f ?? {}).filter(([, v]) => String(v) !== 'All').map(([k, v]) => [k, String(v)]).sort());

function saveCommentary({ id, filters, commentary, base }) {
  if (typeof id !== 'string' || !Array.isArray(commentary) || !commentary.every((l) => typeof l === 'string')) return [400, { error: 'bad request' }];
  let text;
  try { text = fs.readFileSync(COMMENTARY, 'utf8'); } catch { return [404, { error: 'commentary.json not found' }]; }
  if (text !== base) return [409, { error: 'commentary.json changed on disk since the page read it' }];
  const data = JSON.parse(text.replace(/^\uFEFF/, ''));   // a byte order mark stays in the file; scan() skips it as space
  const list = Array.isArray(data) ? data : data.items;
  const root = scan(text);
  const arr = Array.isArray(data) ? root : root.members.findLast((m) => m.key === 'items')?.v;   // a repeated key: the one JSON.parse keeps
  const at = list.findIndex((it) => it && it.id === id && Array.isArray(it.commentary) && setOnly(it.filters) === setOnly(filters));
  if (at < 0) return [404, { error: `no item ${id} with those filters` }];
  const member = arr.items[at].members.findLast((m) => m.key === 'commentary');
  const old = text.slice(member.v.start, member.v.end);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let next;
  if (!commentary.length) next = '[]';
  else if (old.includes('\n') && member.v.items.length) {
    const ind = /([ \t]*)$/.exec(text.slice(member.v.start + 1, member.v.items[0].start))[1];
    const close = /([ \t]*)\]$/.exec(old)[1];
    next = `[${eol}${commentary.map((l) => ind + JSON.stringify(l)).join(`,${eol}`)}${eol}${close}]`;
  } else next = `[${commentary.map((l) => JSON.stringify(l)).join(old.includes('", "') ? ', ' : ',')}]`;
  fs.writeFileSync(COMMENTARY, text.slice(0, member.v.start) + next + text.slice(member.v.end));
  return [200, { ok: true }];
}

/** What a copied reference names: the dashboard (its title, else its folder) and the folder as the project sees it. */
function refInfo() {
  let title = '';
  try { title = String(readJsonFile(path.join(ROOT, 'dashboard.config.json')).title ?? '').trim(); } catch { /* no config */ }
  const project = projectFolder();
  const rel = project ? path.relative(project, ROOT).split(path.sep).join('/') : '';
  return { name: title || path.basename(ROOT), base: rel || path.basename(ROOT) };
}

export function devEdit() {
  const route = (server, url, handler, post) => server.middlewares.use(url, async (req, res) => {
    try {
      if (req.method !== (post ? 'POST' : 'GET')) return send(res, 405, { error: 'method not allowed' });
      if (!allowed(req, res, post)) return undefined;
      return await handler(req, res);
    } catch (e) { return send(res, 400, { error: e.message }); }
  });
  return {
    name: 'dev-edit',
    apply: 'serve',
    // commentary.json is imported by the page, so Vite would reload it on any change and drop an open edit's words:
    // the change goes to the page as a message instead, and the page reloads itself unless an edit is open
    handleHotUpdate({ file, server }) {
      if (path.resolve(file) !== path.resolve(COMMENTARY)) return undefined;
      server.ws.send({ type: 'custom', event: 'dev:commentary-changed' });
      return [];
    },
    configureServer(server) {
      route(server, '/__dev/ref', (req, res) => send(res, 200, refInfo()), false);
      route(server, '/__dev/checked', (req, res) => send(res, 200, readChecked()), false);
      route(server, '/__dev/save-checked', async (req, res) => send(res, ...toggleChecked(await body(req))), true);
      route(server, '/__dev/commentary', async (req, res) => { const [code, out] = saveCommentary(await body(req)); send(res, code, out); }, true);
    },
  };
}
