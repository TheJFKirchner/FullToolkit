// Vite plugin: the page's own files, found through page-map.json. `import ... from 'virtual:page-files'` gives
//   pageMap (the map), themeCss (text), frameHtml / frameCss / frameJs, mastheadHtml / mastheadCss (text; '' for a file
//   the dashboard does not have), and loads the theme's stylesheet (and its font file) on the page; then the map's "fonts"
//   file (the font set, so it wins over the theme) and each card-frame file ("card_frame", "card_frames": loaded once).
//   cardFrames = { default: name|null, sections: { <section id>: name } }, the name read from the frame file's
//   [data-card-frame="<name>"] selectors (a section recorded as "standard" in card_frames: null, no frame on its cards) (Src/Components/Item.jsx puts it on each top-level .lib-card box: hero card or table).
//   motions = { sections: { <section id>: { kind, settings } } } from the map's "motion"; the files Src/Motion/<kind>.js are imported (loaded once).
// The paths come from the map's "theme", "frame" and "masthead" lines (defaults Src/theme.css, Src/Shell/frame.html,
// Src/Shell/masthead.html) and the optional "nav" (navHtml, navCss: the tabs' markup and look; "" with no line); frame.css and frame.js sit beside frame.html, masthead.css beside masthead.html.
// Used by vite.config.js and vite.export.config.js. Not run on its own.
import fs from 'node:fs';
import path from 'node:path';
import { beside } from './headers.mjs';
import { MAP_FILE, readMap } from './pagemap.mjs';

const ID = 'virtual:page-files';
const RESOLVED = `\0${ID}`;

export function pageFiles(root) {
  const abs = (p) => path.resolve(root, p).split(path.sep).join('/');
  const named = (map, key, fallback) => path.resolve(root, String(map?.[key] || fallback));
  return {
    name: 'page-files',
    resolveId: (id) => (id === ID ? RESOLVED : null),
    load(id) {
      if (id !== RESOLVED) return null;
      const map = readMap(root).map ?? {};
      this.addWatchFile(MAP_FILE(root));
      const theme = named(map, 'theme', 'Src/theme.css');
      const frame = named(map, 'frame', 'Src/Shell/frame.html');
      const mast = named(map, 'masthead', 'Src/Shell/masthead.html');
      const nav = map.nav ? path.resolve(root, String(map.nav)) : null;   // the nav piece's own copy (npm run nav): markup and look only
      const lines = [];
      const text = (name, file) => {
        if (fs.existsSync(file)) { lines.push(`import ${name} from '${abs(file)}?raw';`); this.addWatchFile(file); } else lines.push(`const ${name} = '';`);
      };
      if (fs.existsSync(theme)) { lines.push(`import '${abs(theme)}';`); this.addWatchFile(theme); }
      const fonts = path.join(path.dirname(theme), 'theme-fonts.css');
      if (fs.existsSync(fonts)) lines.push(`import '${abs(fonts)}';`);
      const fontsFile = map.fonts ? path.resolve(root, String(map.fonts)) : null;
      if (fontsFile && fs.existsSync(fontsFile)) { lines.push(`import '${abs(fontsFile)}';`); this.addWatchFile(fontsFile); }
      const nameOf = (file) => (fs.existsSync(file) ? /\[data-card-frame="([^"]+)"\]/.exec(fs.readFileSync(file, 'utf8'))?.[1] ?? null : null);
      const loaded = new Set();
      const frame1 = (key) => {
        const file = path.resolve(root, String(key));
        if (!fs.existsSync(file)) return null;
        if (!loaded.has(file)) { loaded.add(file); lines.push(`import '${abs(file)}';`); this.addWatchFile(file); }
        return nameOf(file);
      };
      const cardFrames = { default: map.card_frame ? frame1(map.card_frame) : null, sections: {} };
      for (const [sec, f] of Object.entries(map.card_frames && typeof map.card_frames === 'object' ? map.card_frames : {})) cardFrames.sections[sec] = String(f) === 'standard' ? null : frame1(f);   // "standard": a card its item does not suit, drawn without the frame
      // motions: each used motion's file (Src/Motion/<name>.js, registers window.__motions) loaded once; sections = { <id>: { kind, settings } }
      const motions = { sections: {} };
      const motionMap = map.motion && typeof map.motion === 'object' && !Array.isArray(map.motion) ? map.motion : {};
      for (const [sec, m] of Object.entries(motionMap)) {
        const { kind, ...settings } = typeof m === 'string' ? { kind: m } : m && typeof m === 'object' ? m : {};
        if (typeof kind !== 'string' || !kind) continue;
        motions.sections[sec] = { kind, settings };
        const file = path.resolve(root, 'Src', 'Motion', `${kind}.js`);
        if (fs.existsSync(file) && !loaded.has(file)) { loaded.add(file); lines.push(`import '${abs(file)}';`); this.addWatchFile(file); }
      }
      text('themeCss', theme);
      text('frameHtml', frame);
      text('frameCss', beside(frame, '.css'));
      text('frameJs', beside(frame, '.js'));
      text('mastheadHtml', mast);
      text('mastheadCss', beside(mast, '.css'));
      if (nav) { text('navHtml', nav); text('navCss', beside(nav, '.css')); } else lines.push("const navHtml = '', navCss = '';");
      lines.push(`export const pageMap = ${JSON.stringify(map)};`, `export const cardFrames = ${JSON.stringify(cardFrames)};`, `export const motions = ${JSON.stringify(motions)};`, 'export { themeCss, frameHtml, frameCss, frameJs, mastheadHtml, mastheadCss, navHtml, navCss };');
      return lines.join('\n');
    },
    handleHotUpdate({ file, server }) {   // the map changed: the page reloads with the new tabs, order and words
      if (path.resolve(file) === MAP_FILE(root)) {
        const mod = server.moduleGraph.getModuleById(RESOLVED);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
        return [];
      }
      return undefined;
    },
  };
}
