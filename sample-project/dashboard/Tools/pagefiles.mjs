// Vite plugin: the page's own files, found through page-map.json. `import ... from 'virtual:page-files'` gives
//   pageMap (the map), themeCss (text), frameHtml / frameCss / frameJs, mastheadHtml / mastheadCss (text; '' for a file
//   the dashboard does not have), and loads the theme's stylesheet (and its font file) on the page.
// The paths come from the map's "theme", "frame" and "masthead" lines (defaults Src/theme.css, Src/Shell/frame.html,
// Src/Shell/masthead.html); frame.css and frame.js sit beside frame.html, masthead.css beside masthead.html.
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
      const lines = [];
      const text = (name, file) => {
        if (fs.existsSync(file)) { lines.push(`import ${name} from '${abs(file)}?raw';`); this.addWatchFile(file); } else lines.push(`const ${name} = '';`);
      };
      if (fs.existsSync(theme)) { lines.push(`import '${abs(theme)}';`); this.addWatchFile(theme); }
      const fonts = path.join(path.dirname(theme), 'theme-fonts.css');
      if (fs.existsSync(fonts)) lines.push(`import '${abs(fonts)}';`);
      text('themeCss', theme);
      text('frameHtml', frame);
      text('frameCss', beside(frame, '.css'));
      text('frameJs', beside(frame, '.js'));
      text('mastheadHtml', mast);
      text('mastheadCss', beside(mast, '.css'));
      lines.push(`export const pageMap = ${JSON.stringify(map)};`, 'export { themeCss, frameHtml, frameCss, frameJs, mastheadHtml, mastheadCss };');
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
