// An older frame.html holds the masthead inside it (its words typed in the spots, its period box named in the markup,
// both styles and both scripts in the one file). This splits it into the two piece-folder forms:
//   frame.html (the shell, {{masthead}} where the masthead was), frame.css, frame.js
//   masthead.html (the masthead, {{title}} {{description}} {{prepared_by}} {{date}} {{logo}} {{period}}), masthead.css
// The file as it was is kept as frame.html.old.txt. Used by npm run convert only; the words must be read first
// (wordsOf) and go to page-map.json.
import fs from 'node:fs';
import path from 'node:path';
import { FRAME_FILE, MASTHEAD_FILE, beside, spotText } from './headers.mjs';
import { copyKeeping } from './pieces.mjs';

const SPOTS = [['title', 'title'], ['description', 'description'], ['prepared-by', 'prepared_by'], ['date', 'date'], ['logo', 'logo']];
const STYLE = /<style(?:\s+data-css="([^"]*)")?[^>]*>([\s\S]*?)<\/style>\s*/g;
const SCRIPT = /<script(?:\s+data-js="([^"]*)")?[^>]*>([\s\S]*?)<\/script>\s*/g;
/** Styles scoped to a wrapper (`[data-item="MH-04"] .cb`) with the prefix taken off, for a piece whose wrapper is gone:
 *  the library's own css uses plain class selectors. */
const unscope = (css, id) => css.split(`[data-item="${id}"] `).join('').split(`[data-item="${id}"]`).join('');
const MASTHEAD_BLOCK = /<div\b[^>]*\bdata-item="(MH-\d+)"[^>]*>/;

/** Is this frame the old form: the masthead inside it, no {{masthead}} place? */
export const holdsMasthead = (html) => Boolean(html) && !html.includes('{{masthead}}') && MASTHEAD_BLOCK.test(html);

/** The masthead's words typed in an old frame: { title, description, prepared_by, date, logo (an image's src, or '') ; logoMarkup (other markup in the spot) }. */
export function wordsOf(html) {
  const out = { title: spotText(html, 'title'), description: spotText(html, 'description'), prepared_by: spotText(html, 'prepared-by'), date: spotText(html, 'date'), logo: '', logoMarkup: '' };
  const inner = /<(\w+)[^>]*\bdata-spot="logo"[^>]*>([\s\S]*?)<\/\1>/.exec(html)?.[2] ?? '';
  out.logo = /<img\b[^>]*\bsrc="([^"]*)"/i.exec(inner)?.[1] ?? '';
  if (!out.logo && inner.trim()) out.logoMarkup = inner.trim();
  return out;
}

/** Splits the dashboard's frame.html. Returns null when there is nothing to split, else { shell, masthead, files: [paths] }. */
export function splitFrame(root) {
  const frameFile = FRAME_FILE(root);
  if (!fs.existsSync(frameFile)) return null;
  const html = fs.readFileSync(frameFile, 'utf8').replace(/\r\n/g, '\n');
  if (!holdsMasthead(html)) return null;
  const styles = [...html.matchAll(STYLE)].map((m) => ({ id: m[1] ?? '', text: m[2].trim() }));
  const scripts = [...html.matchAll(SCRIPT)].map((m) => ({ id: m[1] ?? '', text: m[2].trim() }));
  let markup = html.replace(STYLE, '').replace(SCRIPT, '').replace(/^\s*<!--[\s\S]*?-->\s*/, '').trim();
  const open = MASTHEAD_BLOCK.exec(markup);
  const mid = open[1];
  // the masthead's wrapper: from its opening div to the div that closes it
  let depth = 0;
  let end = open.index;
  for (const m of markup.slice(open.index).matchAll(/<(\/?)div\b[^>]*>/g)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) { end = open.index + m.index + m[0].length; break; }
  }
  const block = markup.slice(open.index, end);
  let inner = block.replace(/^<div\b[^>]*>\s*/, '').replace(/\s*<\/div>$/, '');
  // a box (an element naming its script): its own place; the period's is {{period}}, another's is named for its script
  const boxes = [];
  inner = inner.replace(/<(\w+)([^>]*\bdata-visual-file="([^"]*)"[^>]*)>[\s\S]*?<\/\1>/g, (all, tag, attrs, vf) => {
    const place = /\bdata-spot="period"/.test(attrs) ? 'period' : vf.replace(/\.visual\.js$/, '');
    boxes.push(place);
    return `<${tag}${attrs.replace(/\s+data-item="[^"]*"/, '').replace(/\s+data-visual-file="[^"]*"/, '')}>{{${place}}}</${tag}>`;
  });
  for (const [spot, place] of SPOTS) {
    if (inner.includes(`data-spot="${spot}"`) && boxes.some((b) => new RegExp(`data-spot="${spot}"[^>]*>\\{\\{${b}\\}\\}`).test(inner))) continue;   // that spot is a box
    inner = inner.replace(new RegExp(`(<(\\w+)[^>]*\\bdata-spot="${spot}"[^>]*>)[\\s\\S]*?(<\\/\\2>)`), `$1{{${place}}}$3`);
  }
  if (!boxes.includes('period') && /\bdata-spot="period"/.test(inner)) inner = inner.replace(/(<(\w+)[^>]*\bdata-spot="period"[^>]*>)[\s\S]*?(<\/\2>)/, '$1{{period}}$3');
  const shell = styles.find((s) => /^SH-/.test(s.id))?.id ?? /data-shell="([\w-]+)"/.exec(markup)?.[1] ?? 'shell';
  const kind = /data-shell="([\w-]+)"/.exec(markup)?.[1] ?? '';
  const frameMarkup = `${markup.slice(0, open.index)}{{masthead}}${markup.slice(end)}`;
  const mastFile = MASTHEAD_FILE(root);
  fs.writeFileSync(`${frameFile}.old.txt`, html);
  const files = [];
  const put = (to, text) => { if (copyKeeping(to, text) !== 'same') files.push(path.relative(root, to).split(path.sep).join('/')); };
  put(frameFile, `<!-- ${shell} ${kind}, split from the old frame.html by npm run convert. Edit freely. -->\n${frameMarkup}\n`);
  put(beside(frameFile, '.css'), `/* ${shell} ${kind}, split from the old frame.html by npm run convert. Edit freely. */\n${((c) => (frameMarkup.includes(`data-item="${shell}"`) ? c : unscope(c, shell)))(styles.filter((s) => s.id !== mid).map((s) => s.text).join('\n'))}\n`);
  put(beside(frameFile, '.js'), `// ${shell} ${kind}, split from the old frame.html by npm run convert. Edit freely.\n${scripts.filter((s) => s.id !== mid).map((s) => s.text).join('\n')}\n`);
  put(mastFile, `<!-- ${mid}, split from the old frame.html by npm run convert. Edit freely. -->\n${inner}\n`);
  put(beside(mastFile, '.css'), `/* ${mid}, split from the old frame.html by npm run convert. Edit freely. */\n${unscope(styles.filter((s) => s.id === mid).map((s) => s.text).join('\n'), mid)}\n`);
  return { shell, masthead: mid, files };
}
