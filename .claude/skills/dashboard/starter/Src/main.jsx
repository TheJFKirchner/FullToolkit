// Live dashboard entry: every section page-map.json lists (Sections/index.js), and its tabs.
// A section's note is its `export const note` (text above the chart, live numbers as {metric|format}).
// Dev mode (Src/Dev/, address ending ?dev=1) is loaded only by npm run dev: `import.meta.env.DEV` is false in a build,
// so the served and offline pages never contain it.
import './host.css';   // first, so the page's theme, fonts and card frame (loaded next) out-rank the library's card styles at equal specificity
import 'virtual:page-files';   // loads the theme the page map names (npm run theme -- <TH id>)
import * as registry from './Sections/index.js';
import { mount } from './App.jsx';
import { installDevKit } from './Lib/devkit.js';

const sections = registry.default;
const tabs = registry.tabs ?? [];
const notes = Object.fromEntries(sections.filter((m) => typeof m.note === 'string' && m.note.trim()).map((m) => [m.meta.id, m.note.trim()]));
const start = () => mount({ sections, tabs, notes });

if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('dev') === '1') {
  import('./Dev/kit.jsx').then((m) => { installDevKit(m.default); start(); m.default.mountLayer(); }, (e) => { console.warn(`dev mode did not load: ${e.message}`); start(); });
} else {
  start();
}
