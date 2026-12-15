// Notes: quick, not-yet-filed notes (a daily or weekly note, meeting jottings...) in the wiki chosen
// as the notes home (the personal wiki by default). Their places are fixed, to fit the toolkit's
// filing scripts, and a note's state is where its file sits (nothing else records it):
//   raw/notes/open/<name>.md   open: being written
//   raw/notes/<name>.md        wrapped: waiting for ingest (the scripts file every file directly here)
//   raw/processed/<name>.md    ingested: moved here by the scripts, text unchanged (a clash adds -2);
//                              only files with the frontmatter the app writes on wrap count as notes
// Templates: Daily and Weekly ship with the app (app/templates/Notes); a file in the notes wiki's
// templates/notes/ folder replaces the built-in one of its name or adds a new one.
//
//   ---
//   type: daily
//   started: 2026-10-31
//   status: open            <- "wrapped" once wrapped, with ended: <date>
//   tags: [daily-note]
//   ---
//   # Daily · Saturday, October 31
//
//   Text before the first section.
//
//   ## 09:15 · Standup       <- one "## " section per meeting or topic
//   - ...

const pad = (n) => String(n).padStart(2, '0');

// YYYY-MM-DD in local time.
export function isoDate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

// "Today", "Tomorrow", "Yesterday", "Mon, Nov 2", or with the year if it isn't this year.
export function friendlyDate(iso, today = isoDate()) {
  if (iso === today) return 'Today';
  if (iso === addDays(today, 1)) return 'Tomorrow';
  if (iso === addDays(today, -1)) return 'Yesterday';
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const options = { weekday: 'short', month: 'short', day: 'numeric' };
  if (y !== Number(today.slice(0, 4))) options.year = 'numeric';
  return date.toLocaleDateString(undefined, options);
}

// The fixed places, inside the notes wiki (lower case, as the toolkit's scripts use them).
export const OPEN_DIR = 'raw/notes/open';
export const WRAPPED_DIR = 'raw/notes';
export const INGESTED_DIR = 'raw/processed';
export const SESSIONS_DIR = 'raw/sessions';
export const NOTE_TEMPLATES_DIR = 'templates/notes';
export const STATE_DIR = { open: OPEN_DIR, wrapped: WRAPPED_DIR, ingested: INGESTED_DIR };

// True when `path` is a file directly in `dir` (not in a folder below it).
export const directlyIn = (path, dir) => path.startsWith(`${dir}/`) && path.indexOf('/', dir.length + 1) < 0;
const fileName = (path) => path.slice(path.lastIndexOf('/') + 1);

// A wiki's templates/ folder (page templates directly in it, note templates in templates/notes):
// starting points only, never a graph node, tag or link.
export const isTemplatePath = (path) => /^templates\//i.test(path);

// Which notes list a file is in, from where it sits: 'open' | 'wrapped' | 'ingested' | null (not a
// note). In raw/processed/, only what the app wrapped counts (status: wrapped, ended: ...): the
// other files there are documents the scripts filed.
export function noteState(path, properties) {
  if (!/\.md$/i.test(path)) return null;
  if (directlyIn(path, OPEN_DIR)) return 'open';
  if (directlyIn(path, WRAPPED_DIR)) return 'wrapped';
  if (directlyIn(path, INGESTED_DIR)) {
    const p = properties || {};
    return String(p.status ?? '').toLowerCase() === 'wrapped' && p.ended != null && p.ended !== '' ? 'ingested' : null;
  }
  return null;
}

// A session document: an .md file directly in raw/sessions/, except unfiled.md.
export const isSessionPath = (path) => directlyIn(path, SESSIONS_DIR) && /\.md$/i.test(path) && fileName(path).toLowerCase() !== 'unfiled.md';

// Kept out of the graph (still in the file tree): every other file under raw/, everything under brain-work/.
export const isOffGraphPath = (path) => /^brain-work\//.test(path) || (/^raw\//.test(path) && !isSessionPath(path));

// Where a note goes for a state: the same file name in that state's folder.
export const pathFor = (path, state) => `${STATE_DIR[state]}/${fileName(path)}`;

// What the Notes list shows about a note. state: where it sits; wrapped: anything but open (read-only).
export function noteInfo(note) {
  const p = note.properties || {};
  const text = (value) => (value === undefined || value === null ? '' : String(value));
  const state = note.noteState || 'open';
  return {
    type: text(p.type),
    started: text(p.started) || (/^\d{4}-\d{2}-\d{2}/.exec(note.name) || [''])[0],
    ended: text(p.ended),
    state,
    wrapped: state !== 'open',
  };
}

// A note that was on screen and has gone: the scripts filed it into raw/processed/ (same name, or
// "-2", "-3"... before the extension), or the app moved it. -> its new id, or null. The text is
// unchanged by a move, so a file there with the same text is it.
export function findMoved(vault, note) {
  if (!vault || !note) return null;
  const base = note.name.toLowerCase();
  const sameName = (n) => {
    const name = n.name.toLowerCase();
    return name === base || (name.startsWith(`${base}-`) && /^\d+$/.test(name.slice(base.length + 1)));
  };
  const found = [...vault.notes.values()].filter((n) => n.folder === note.folder && n.noteState && sameName(n));
  return (found.find((n) => n.content === note.content) || null)?.id || null;
}

// The built-in templates, shipped in app/templates/Notes and read in place (never copied).
export const BUILT_IN_TEMPLATES = ['Daily', 'Weekly'];
let builtIn = {};
export async function loadBuiltInTemplates() {
  const out = {};
  for (const name of BUILT_IN_TEMPLATES) {
    try {
      const reply = await fetch(`templates/Notes/${name}.md`, { cache: 'no-store' });
      if (reply.ok) out[name] = (await reply.text()).replace(/^﻿/, '').replace(/\r\n/g, '\n');
    } catch { /* not served: that one is left out */ }
  }
  builtIn = out;
}

// Note templates for the notes wiki: the built-in ones, replaced or added to by the files directly
// in its templates/notes/ folder. Deleting a file there brings the built-in one back.
// -> [{ name, id (null for a built-in one not saved yet), text }]
export function templatesIn(vault, alias) {
  const byName = new Map(Object.entries(builtIn).map(([name, text]) => [name.toLowerCase(), { name, id: null, text }]));
  for (const note of vault?.notes.values() || []) {
    if (note.folder === alias && directlyIn(note.path, NOTE_TEMPLATES_DIR) && /\.md$/i.test(note.path)) {
      byName.set(note.name.toLowerCase(), { name: note.name, id: note.id, text: note.content });
    }
  }
  return [...byName.values()].sort((a, b) => order(a.name) - order(b.name) || a.name.localeCompare(b.name));
}
const order = (name) => ({ daily: 0, weekly: 1 })[name.toLowerCase()] ?? 2;

// ---- The "last edited" stamp -------------------------------------------------------------------
// Set on a page saved from the full editor or an in-place edit, and on a note when it's wrapped:
// last_edited_by (when the user's name is set) and last_edited (YYYY-MM-DD).

export function stampChanges(name, date = isoDate()) {
  const changes = {};
  const who = String(name || '').trim();
  if (who) changes.last_edited_by = /^[\p{L}\p{N}][\p{L}\p{N} .'_-]*$/u.test(who) && !/\s$/.test(who) ? who : JSON.stringify(who);
  changes.last_edited = date;
  return changes;
}

// A page's lines with the stamp: the two keys updated in place, or added at the end of the
// frontmatter; a page without frontmatter gets one holding only them. Nothing else changes.
export function stampLines(lines, changes) {
  const close = lines[0] === '---' ? lines.findIndex((l, i) => i > 0 && /^---\s*$/.test(l)) : -1;
  if (close < 0) return [...withProperties([], changes), ...lines];
  return [...withProperties(lines.slice(0, close + 1), changes), ...lines.slice(close + 1)];
}

// Fills in {{date}} 2026-10-31, {{time}} 09:15, {{day}} Saturday, October 31,
// {{week}} 44, {{year}} 2026.
export function fillTemplate(text, { now = new Date() } = {}) {
  const values = {
    date: isoDate(now),
    time: clock(now),
    day: now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
    week: String(isoWeek(now)),
    year: String(now.getFullYear()),
  };
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (all, key) => (key in values ? values[key] : all));
}

// raw/notes/open/2026-10-31 Daily.md, or "... Daily 2.md" if that name is taken by an open or a
// wrapped note (so wrapping it later needs no new name).
export function newNotePath(vault, alias, templateName, now = new Date()) {
  const base = `${isoDate(now)} ${templateName}`;
  const taken = (name) => [...vault.notes.values()].some((n) => n.folder === alias
    && (n.noteState === 'open' || n.noteState === 'wrapped') && fileName(n.path).toLowerCase() === name.toLowerCase());
  let name = `${base}.md`;
  for (let i = 2; taken(name); i++) name = `${base} ${i}.md`;
  return `${OPEN_DIR}/${name}`;
}

export function clock(now = new Date()) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function isoWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

// ---- A note as parts the Notes view edits --------------------------------------------

// -> { front: [frontmatter lines, with the --- lines] or [], title, intro, sections: [{ heading, text }],
//      layout: the lines exactly as they were, so noteLines can give back untouched parts unchanged }
export function parseNote(content) {
  const lines = content.split(/\r?\n/);
  let i = 0;
  let front = [];
  if (lines[0] === '---') {
    const close = lines.findIndex((l, j) => j > 0 && /^---\s*$/.test(l));
    if (close > 0) {
      front = lines.slice(0, close + 1);
      i = close + 1;
    }
  }
  const pre = [];
  while (i < lines.length && !lines[i].trim()) pre.push(lines[i++]);
  let title = '';
  let titleLine = null;
  const h1 = /^#[ \t]+(.*?)[ \t]*$/.exec(lines[i] || '');
  if (h1) {
    title = h1[1];
    titleLine = lines[i++];
  }

  const intro = [];
  const sections = [];
  let inFence = false;
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    const heading = !inFence && /^##[ \t]+(.*?)[ \t]*$/.exec(line);
    if (heading) sections.push({ heading: heading[1], line, lines: [] });
    else (sections.length ? sections[sections.length - 1].lines : intro).push(line);
  }
  const parts = {
    front,
    title,
    intro: trimBlank(intro).join('\n'),
    sections: sections.map((s) => ({ heading: s.heading, text: trimBlank(s.lines).join('\n') })),
  };
  parts.layout = {
    pre, title, titleLine,
    intro: { text: parts.intro, raw: intro },
    sections: sections.map((s, n) => ({ heading: s.heading, line: s.line, text: parts.sections[n].text, raw: s.lines })),
  };
  return parts;
}

// The file's lines for those parts (ending with an empty line = a final newline). With the
// layout parseNote gave (and each section's `index` in it), a part that wasn't changed keeps
// its lines exactly, blank lines included; a changed part keeps the blank lines around it.
export function noteLines({ front, title, intro, sections, layout }) {
  const out = [...front];
  if (layout) out.push(...layout.pre);
  const hadTitle = layout?.titleLine != null;
  if (hadTitle && title.trim() === layout.title.trim()) out.push(layout.titleLine);
  else if (title.trim()) out.push(`# ${title.trim()}`, ...(hadTitle ? [] : [''])); // the blank line after an old title is the intro's
  out.push(...part(intro, layout?.intro, false));
  for (const section of sections) {
    const was = layout?.sections[section.index];
    const heading = section.heading.trim();
    out.push(was && heading === was.heading.trim() ? was.line : `## ${heading || 'Untitled'}`);
    out.push(...part(section.text, was, true));
  }
  if (!layout && out[out.length - 1] !== '') out.push('');
  return out;
}

// A part's lines: as they were if its text is unchanged, else its new text between the blank
// lines that were around it. A part that's new (or was only blank lines) is followed by one
// blank line; without one, so is an empty intro (alwaysBlank: false) — it's left out.
function part(text, was, alwaysBlank) {
  const lines = trimBlank(text.split('\n'));
  if (was && lines.join('\n') === was.text) return [...was.raw];
  const lead = was ? was.raw.findIndex((l) => l.trim()) : -1;
  if (lead < 0) {
    const blanks = was?.raw.length ? was.raw : [''];
    return lines.length || alwaysBlank ? [...lines, ...blanks] : [...(was?.raw || [])];
  }
  let trail = 0;
  while (!was.raw[was.raw.length - 1 - trail].trim()) trail++;
  return [...was.raw.slice(0, lead), ...lines, ...was.raw.slice(was.raw.length - trail)];
}

// Sets (or, with null, removes) simple "key: value" lines in frontmatter lines.
export function withProperties(front, changes) {
  const lines = front.length ? [...front] : ['---', '---'];
  for (const [key, value] of Object.entries(changes)) {
    const at = lines.findIndex((l, i) => i > 0 && i < lines.length - 1 && new RegExp(`^${key}:`).test(l));
    if (value === null) {
      if (at >= 0) lines.splice(at, 1);
    } else if (at >= 0) {
      lines[at] = `${key}: ${value}`;
    } else {
      lines.splice(lines.length - 1, 0, `${key}: ${value}`);
    }
  }
  return lines;
}

function trimBlank(lines) {
  let a = 0;
  let b = lines.length;
  while (a < b && !lines[a].trim()) a++;
  while (b > a && !lines[b - 1].trim()) b--;
  return lines.slice(a, b);
}
