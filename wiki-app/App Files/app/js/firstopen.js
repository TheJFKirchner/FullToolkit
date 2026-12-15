// The first open: shown instead of the app until the person has given their name and connected a
// wiki. Steps, each only when needed:
//   name    "What's your name?", prefilled from the Name line of their CLAUDE.local.md if any
//   found   the personal and team wikis their CLAUDE.local.md names: connect them, or choose by hand
//   pick    "Where's your wiki?" (folder picker), then "Is this personal, team or other?"
//   more    connect another wiki, or finish
//   notes   where notes will be saved (the personal wiki, else the first), a picker if several
// The host's firstOpenInfo reads CLAUDE.local.md; with no file (or no workspace) it finds nothing
// and the page just asks, without mentioning the file.
// The name is kept in the settings as `userName` (localStorage, mirrored to settings.json by
// persist.js); read it with userName().

import { call } from './bridge.js';
import { LABEL_TEXT, labelOf, aliasWithLabel, setLabel } from './roles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NAME_KEY = 'userName';
const NOTES_HOME_KEY = 'notesFolder'; // the alias of the wiki new notes go in (main.js notesFolder())

export function userName() {
  try { return (localStorage.getItem(NAME_KEY) || '').trim(); } catch { return ''; }
}

export function setUserName(name) {
  try { localStorage.setItem(NAME_KEY, String(name || '').trim()); } catch { /* storage unavailable */ }
}

// Whether the first open still has something to ask.
export const firstOpenNeeded = (workspace) => !userName() || !workspace.list().length;

// Shows the steps in `container` and resolves once the person has finished.
export async function runFirstOpen(container, { workspace }) {
  const info = await call('firstOpenInfo').catch(() => ({ name: '', wikis: [] }));
  const found = (info.wikis || []).filter((w) => w.exists && !workspace.hasRoot(w.path));
  const missing = (info.wikis || []).filter((w) => !w.exists);
  const askWikis = !workspace.list().length;
  let step = !userName() ? 'name' : askWikis ? (found.length ? 'found' : 'pick') : null;
  let name = userName() || info.name || '';
  let picked = null;           // { root } chosen in the pick step
  let pickLabel = '';
  let message = '';            // a line for the person (a label that moved, a folder already connected)
  let error = '';
  let busy = false;

  if (!step) return;
  const app = document.getElementById('app');
  app.hidden = true;
  container.hidden = false;

  const missingNote = (then = '') => missing.length
    ? `<p class="setup-warning">${missing.map((w) => `Your ${w.label} wiki was expected at <code>${esc(w.path)}</code>, but there is no folder there.`).join(' ')}${then}</p>`
    : '';
  const defaultLabel = () => (!aliasWithLabel('personal') ? 'personal' : !aliasWithLabel('team') ? 'team' : 'other');
  const connectedList = () => `<ul class="first-open-list">${workspace.list().map((f) =>
    `<li><strong>${esc(f.alias)}</strong> <span class="role-badge role-${labelOf(f.alias)}">${LABEL_TEXT[labelOf(f.alias)]}</span> <code>${esc(f.root)}</code></li>`).join('')}</ul>`;
  const notesHome = () => {
    const folders = workspace.list();
    return (folders.find((f) => f.alias === aliasWithLabel('personal')) || folders[0])?.alias;
  };

  const steps = {
    name: () => `
      <h1>Welcome to WikiApp</h1>
      <label class="field-label" for="first-name">What's your name?</label>
      <input id="first-name" class="text-input" value="${esc(name)}" spellcheck="false" autocomplete="off">
      <p class="field-hint">You can change it later in Settings.</p>
      <div class="dialog-actions"><span class="spacer"></span>
        <button class="primary-button" data-act="name" ${name.trim() ? '' : 'disabled'}>Continue</button></div>`,
    found: () => {
      const where = found.map((w) => `your ${w.label} wiki at <code>${esc(w.path)}</code>`).join(' and ');
      return `
      <h1>Connect your wikis</h1>
      <p>Found ${where}. Connect ${found.length > 1 ? 'them' : 'it'}?</p>
      ${missingNote()}
      <div class="dialog-actions"><span class="spacer"></span>
        <button class="secondary-button" data-act="by-hand">Choose folders myself</button>
        <button class="primary-button" data-act="connect-found" ${busy ? 'disabled' : ''}>Connect ${found.length > 1 ? 'them' : 'it'}</button></div>`;
    },
    pick: () => `
      <h1>${workspace.list().length ? 'Connect another wiki' : 'Connect your wiki'}</h1>
      ${workspace.list().length ? '' : missingNote(" Choose your wiki's folder below.")}
      <label class="field-label">Where's your wiki?</label>
      <div class="field-row"><div class="path-display">${picked ? esc(picked.root) : 'No folder chosen'}</div>
        <button class="secondary-button" data-act="browse">Browse…</button></div>
      ${picked ? `<label class="field-label">Is this personal, team or other?</label>
        <div class="first-open-labels">${['personal', 'team', 'other'].map((l) =>
          `<label class="settings-radio"><input type="radio" name="first-label" value="${l}" ${l === pickLabel ? 'checked' : ''}> ${LABEL_TEXT[l]}</label>`).join('')}</div>` : ''}
      <div class="dialog-actions">
        ${workspace.list().length ? '<button class="secondary-button" data-act="back-more">Back</button>' : ''}<span class="spacer"></span>
        <button class="primary-button" data-act="connect-picked" ${picked && !busy ? '' : 'disabled'}>Connect</button></div>`,
    more: () => `
      <h1>Your wikis</h1>
      ${connectedList()}
      <div class="dialog-actions"><span class="spacer"></span>
        <button class="secondary-button" data-act="another">Connect another wiki</button>
        <button class="primary-button" data-act="finish">Finish</button></div>`,
    notes: () => {
      const folders = workspace.list();
      const home = notesHome();
      return `
      <h1>Almost done</h1>
      ${folders.length > 1
        ? `<label class="field-label" for="first-notes">Your notes will be saved in</label>
           <select id="first-notes" class="text-input">${folders.map((f) => `<option value="${esc(f.alias)}" ${f.alias === home ? 'selected' : ''}>${esc(f.alias)} (${LABEL_TEXT[labelOf(f.alias)]})</option>`).join('')}</select>`
        : `<p>Your notes will be saved in <strong>${esc(home)}</strong>.</p>`}
      <p class="field-hint">You can change this later in Settings.</p>
      <div class="dialog-actions"><span class="spacer"></span>
        <button class="primary-button" data-act="done">Start</button></div>`;
    },
  };

  const draw = () => {
    container.innerHTML = `<div class="setup-card first-open" data-step="${step}">${steps[step]()}
      ${message ? `<p class="field-hint" role="status">${esc(message)}</p>` : ''}
      <p class="field-error" role="alert">${esc(error)}</p></div>`;
    const box = container.querySelector('input.text-input, select.text-input');
    if (box && step === 'name') box.focus();
  };

  // Adds a folder to the workspace with its label; says so if another wiki lost that label.
  async function connect(root, label) {
    const alias = workspace.suggestAlias(root);
    workspace.add(root, alias);
    const { demoted } = await setLabel(workspace.find(alias), label, workspace.list());
    if (demoted) message = `${demoted} was ${LABEL_TEXT[label]}; it is now Other.`;
  }

  return new Promise((resolve) => {
    const finish = () => {
      container.hidden = true;
      container.innerHTML = '';
      app.hidden = false;
      resolve();
    };
    const afterName = () => (askWikis ? (found.length ? 'found' : 'pick') : null);

    container.addEventListener('input', (e) => {
      if (e.target.id === 'first-name') {
        name = e.target.value;
        container.querySelector('[data-act="name"]').disabled = !name.trim();
      } else if (e.target.name === 'first-label') pickLabel = e.target.value;
    });
    container.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.id === 'first-name' && name.trim()) container.querySelector('[data-act="name"]').click();
    });
    container.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act || busy) return;
      error = '';
      try {
        if (act === 'name') {
          setUserName(name);
          step = afterName();
          if (!step) return finish();
        } else if (act === 'by-hand') {
          step = 'pick';
          pickLabel = defaultLabel();
        } else if (act === 'connect-found') {
          busy = true;
          draw();
          for (const w of found) if (!workspace.hasRoot(w.path)) await connect(w.path, w.label);
          step = 'more';
        } else if (act === 'browse') {
          const path = await call('pickFolder').catch(() => null);
          if (!path) return;
          if (workspace.hasRoot(path)) {
            error = 'That folder is already connected.';
          } else {
            const scan = await call('scanVault', { path, watch: false });
            picked = { root: scan.root };
            pickLabel = pickLabel || defaultLabel();
          }
        } else if (act === 'connect-picked') {
          busy = true;
          draw();
          await connect(picked.root, pickLabel || 'other');
          picked = null;
          step = 'more';
        } else if (act === 'another') {
          step = 'pick';
          picked = null;
          pickLabel = defaultLabel();
          message = '';
        } else if (act === 'back-more') {
          step = 'more';
        } else if (act === 'finish') {
          step = 'notes';
          message = '';
        } else if (act === 'done') {
          const chosen = container.querySelector('#first-notes')?.value || notesHome();
          if (chosen) localStorage.setItem(NOTES_HOME_KEY, chosen);
          return finish();
        }
      } catch (err) {
        error = err.message;
      } finally {
        busy = false;
      }
      draw();
    });
    if (step === 'pick') pickLabel = defaultLabel();
    draw();
  });
}
