// Each connected wiki has one label, kept by the host in the settings folder (getWikiLabels /
// setWikiLabel): Personal (at most one wiki), Team (at most one) or Other (every other wiki, and
// any new one). Labels restrict nothing: every page in every wiki stays editable. They say which
// wiki is which, for example where notes are saved by default.
// This module holds the page's copy and tells the views when it changes.

import { call } from './bridge.js';

export const LABELS = ['personal', 'team', 'other'];
export const LABEL_TEXT = { personal: 'Personal', team: 'Team', other: 'Other' };
export const LABEL_HELP = 'Which wiki is which: one can be your Personal wiki and one your Team wiki; any others are Other. Labels change nothing about what you can edit.';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let labels = {};
const listeners = [];

export const onLabelsChange = (fn) => listeners.push(fn);
export const labelOf = (alias) => labels[alias] || 'other';
export const aliasWithLabel = (label) => Object.keys(labels).find((a) => labels[a] === label) || null;

const plain = (folders) => folders.map((f) => ({ alias: f.alias, root: f.root }));

function take(next) {
  labels = { ...(next?.labels || {}) };
  for (const fn of listeners) fn(labels);
}

// folders: the workspace's list (the page's own copy is newer than the saved settings).
export async function loadLabels(folders) {
  try {
    take(await call('getWikiLabels', { workspace: plain(folders) }));
  } catch { /* keep the last copy */ }
  return labels;
}

// -> { demoted: alias | null }. A second Personal or Team turns the wiki that had it to Other.
export async function setLabel(folder, label, folders) {
  const result = await call('setWikiLabel', { alias: folder.alias, root: folder.root, label, workspace: plain(folders) });
  take(result);
  return { demoted: result.demoted || null };
}

// A small badge to put beside a wiki's name.
export function labelBadge(alias) {
  const label = labelOf(alias);
  return `<span class="role-badge role-${label}" title="${esc(LABEL_HELP)}">${LABEL_TEXT[label]}</span>`;
}

// The three choices as <option>s, `current` selected.
export const labelOptions = (current) =>
  LABELS.map((l) => `<option value="${l}" ${l === current ? 'selected' : ''}>${LABEL_TEXT[l]}</option>`).join('');
