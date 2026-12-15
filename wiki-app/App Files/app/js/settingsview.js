// The Settings screen (the gear at the bottom of the rail):
//   Your name            kept as userName (firstopen.js), shown on what the app stamps
//   Wikis                each connected wiki with its label (Personal, Team or Other); Edit opens
//                        the folder window (alias, colour, label); Add a wiki
//   Notes                the wiki that holds notes and note templates, and where each kind of note
//                        and the templates sit in it (information only: the places are fixed)
//   Settings folder      where WikiApp keeps these settings (information only)
// The settings folder row comes from the host's path list (listPaths). Opening the screen only reads.

import { call } from './bridge.js';
import { LABEL_TEXT, LABEL_HELP, labelOf, labelBadge, labelOptions, setLabel } from './roles.js';
import { userName, setUserName } from './firstopen.js';
import { OPEN_DIR, WRAPPED_DIR, INGESTED_DIR, NOTE_TEMPLATES_DIR, BUILT_IN_TEMPLATES } from './notes.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createSettingsView(container, deps) {
  const { getFolders, getNotesHome, getNotesHint, setNotesHome, onEditFolder, onAddFolder, toast } = deps;
  let rows = [];
  let error = '';

  container.addEventListener('click', onClick);
  container.addEventListener('change', onChange_);

  async function load() {
    try {
      rows = await call('listPaths');
      error = '';
    } catch (err) {
      error = err.message;
    }
    draw();
  }

  const byName = (name) => rows.find((r) => r.name === name);

  // ---- Drawing ----------------------------------------------------------------------------

  function draw() {
    const scroll = container.scrollTop;
    if (error) {
      container.innerHTML = `<div class="settings"><h1>Settings</h1><p class="field-error">${esc(error)}</p><button class="secondary-button" data-act="reload">Try again</button></div>`;
      return;
    }
    const folder = rows.filter((r) => r.name === 'app_folder');

    container.innerHTML = `
      <div class="settings">
        <h1>Settings</h1>
        ${nameSection()}
        ${wikisSection()}
        ${notesSection()}
        ${folderSection(folder)}
      </div>`;
    container.scrollTop = scroll;
  }

  function nameSection() {
    return `<section class="settings-group"><h2>Your name</h2>
      <label class="settings-inline"><input class="text-input" id="settings-name" value="${esc(userName())}" spellcheck="false" autocomplete="off" placeholder="Your name"></label>
      <p class="field-hint">Saved when you leave the box.</p></section>`;
  }

  // Every connected wiki with its label. One Personal and one Team at most: choosing a second makes
  // the wiki that had it Other, and the host says which.
  function wikisSection() {
    const folders = getFolders();
    return `<section class="settings-group"><h2>Wikis</h2>
      <p class="field-hint">${esc(LABEL_HELP)}</p>
      ${folders.length ? folders.map((f) => `<div class="settings-row" data-wiki="${esc(f.alias)}"><div class="settings-row-main"><span class="settings-label">${esc(f.alias)}</span>${labelBadge(f.alias)}</div>
        <div class="settings-path" title="${esc(f.root)}">${esc(f.root)}</div>
        <div class="settings-buttons">
          <label class="settings-inline">Label <select data-act="label" data-alias="${esc(f.alias)}">${labelOptions(labelOf(f.alias))}</select></label>
          <button class="secondary-button" data-act="edit-wiki" data-alias="${esc(f.alias)}">Edit…</button></div></div>`).join('')
        : '<p class="field-hint">No wiki is connected yet.</p>'}
      <div class="settings-buttons"><button class="secondary-button" data-act="add-wiki">Add a wiki…</button></div>
    </section>`;
  }

  // The notes home and, inside it, where each kind of note and the templates are. The places are
  // fixed so the toolkit's ingest finds them.
  function notesSection() {
    const folders = getFolders();
    const home = getNotesHome();
    const hint = getNotesHint();
    const info = [
      ['Open notes', OPEN_DIR, 'Notes being written.'],
      ['Wrapped notes', WRAPPED_DIR, 'Waiting for ingest: Wrap note moves a note here; Reopen moves it back.'],
      ['Ingested notes', INGESTED_DIR, 'Moved here by ingest, unchanged. Read-only in WikiApp.'],
      ['Note templates', NOTE_TEMPLATES_DIR, `${BUILT_IN_TEMPLATES.join(' and ')} are built in. Editing one, or New template…, saves a file here; a file here replaces the built-in one of its name, and deleting it brings the built-in one back.`],
    ];
    return `<section class="settings-group"><h2>Notes</h2>
      ${folders.length ? `<label class="settings-inline">Notes are kept in <select data-act="notes-home">${folders.map((f) =>
        `<option value="${esc(f.alias)}" ${f.alias === home ? 'selected' : ''}>${esc(f.alias)} (${LABEL_TEXT[labelOf(f.alias)]})</option>`).join('')}</select></label>` : ''}
      ${hint ? `<p class="field-hint settings-warning">${esc(hint)}</p>` : ''}
      ${info.map(([label, dir, text]) => `<div class="settings-row"><div class="settings-row-main"><span class="settings-label">${esc(label)}</span></div>
        <div class="settings-path">${esc(dir)}</div><p class="field-hint">${esc(text)}</p></div>`).join('')}
      <p class="field-hint">Folders are made when the first file needs them.</p></section>`;
  }

  function folderSection(list) {
    const r = list[0];
    if (!r) return '';
    return `<section class="settings-group"><h2>Settings folder</h2>
      <p class="field-hint">Where WikiApp keeps your settings. It is fixed, and kept out of git.</p>
      <div class="settings-path" title="${esc(r.path)}">${esc(r.path)}</div>
      <div class="settings-buttons"><button class="secondary-button" data-act="open" data-name="app_folder" ${r.exists ? '' : 'disabled'}>Open</button>
        <button class="link-button" data-act="copy" data-name="app_folder" title="Copy the path">Copy path</button></div></section>`;
  }

  // ---- Actions -----------------------------------------------------------------------------

  async function onClick(e) {
    const button = e.target.closest('[data-act]');
    if (!button || button.disabled || button.tagName === 'SELECT') return;
    const { act, name, alias } = button.dataset;
    try {
      if (act === 'reload') await load();
      else if (act === 'open') await openRow(byName(name));
      else if (act === 'edit-wiki') onEditFolder(alias);
      else if (act === 'add-wiki') onAddFolder();
      else if (act === 'copy') {
        await navigator.clipboard.writeText(byName(name).path);
        toast('Path copied.');
      }
    } catch (err) {
      toast(err.message);
      draw();
    }
  }

  function onChange_(e) {
    const t = e.target;
    if (t.id === 'settings-name') {
      const name = t.value.trim();
      if (!name) {
        t.value = userName();
        toast('Your name can\'t be empty.');
        return;
      }
      setUserName(name);
      toast('Name saved.');
    } else if (t.dataset.act === 'label') {
      const folder = getFolders().find((f) => f.alias === t.dataset.alias);
      if (!folder) return;
      setLabel(folder, t.value, getFolders())
        .then(({ demoted }) => { if (demoted) toast(`${folder.alias} is now ${LABEL_TEXT[t.value]}, so ${demoted} is now Other.`); })
        .catch((err) => toast(err.message));
    } else if (t.dataset.act === 'notes-home') {
      setNotesHome(t.value);
      draw();
      toast(`Notes and note templates now come from ${t.value}.`);
    }
  }

  // Open: the settings folder in the file manager.
  async function openRow(r) {
    const result = await call('openPath', { name: r.name });
    if (result && result.ok === false) toast(result.error);
  }

  return { load, shown: load };
}
