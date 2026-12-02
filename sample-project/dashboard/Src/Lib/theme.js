// The theme is the dashboard's own theme file (page-map.json "theme", Src/theme.css), copied from the library's theme folder
// (npm run theme -- <TH id> replaces it), loaded by the page's files module (Tools/pagefiles.mjs). This file only reads it: the tokens from the page's computed style, as host-runtime.js does.
// An offline report's themeOverrides ({ "--blue": "#C62828" }) are set as custom properties over the block.
import { themeCss } from 'virtual:page-files';

const id = /^\/\*\s*(TH-\d\d)\b/.exec(themeCss)?.[1] ?? 'theme';
let stamp = 0;

/** The theme's id (line 1 of Src/theme.css) and a stamp that changes when overrides are set (visuals redraw on it). */
export const currentTheme = () => ({ name: `${id}${stamp ? `+${stamp}` : ''}` });

/** One token's value now ('--blue' -> '#0170BC'). */
export const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** A report's custom properties over the block: { "--blue": "#C62828" }; other keys are ignored. */
export function setThemeOverrides(changes) {
  const root = document.documentElement;
  let n = 0;
  for (const [k, v] of Object.entries(changes ?? {})) {
    if (!/^--[\w-]+$/.test(k) || typeof v !== 'string') continue;
    if (root.style.getPropertyValue(k) !== v) { root.style.setProperty(k, v); n += 1; }
  }
  if (n) stamp += 1;
}
