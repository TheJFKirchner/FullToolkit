// Fills the {{places}} of a piece of the page (the masthead, the frame) with words and boxes from the page map. Pure: the
// page (Components/Shell.jsx) and `npm run check` use the same rules.
//   fillPlaces(html, values) -> { html, unfilled: [names] }
//   values: { name: text } (escaped) | { name: { html } } (markup as given) | { name: '' } (empty: the one element holding
//   only that place is taken out, so no gap, separator or label is left). A place with no entry stays as {{name}} and is
//   listed in `unfilled` (a check error).
export const placeNames = (html) => [...new Set([...String(html ?? '').matchAll(/\{\{([A-Za-z][\w-]*)\}\}/g)].map((m) => m[1]))];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function fillPlaces(html, values) {
  let out = String(html ?? '');
  const unfilled = [];
  for (const name of placeNames(out)) {
    if (!(name in values)) { unfilled.push(name); continue; }
    const v = values[name];
    const empty = v === '' || v === null || v === undefined || (typeof v === 'object' && !v.html);
    if (empty) {
      // the element holding only this place goes; else (the place sits among other things) just the place
      const own = new RegExp(`<([a-zA-Z][\\w-]*)\\b[^>]*>\\s*\\{\\{${name}\\}\\}\\s*</\\1>`, 'g');
      out = own.test(out) ? out.replace(own, '') : out.split(`{{${name}}}`).join('');
    } else {
      out = out.split(`{{${name}}}`).join(typeof v === 'object' ? v.html : esc(v));
    }
  }
  return { html: out, unfilled };
}

/** The masthead's values from the page map: its words, the logo as an image, and each box the dashboard has a script
 *  for (`boxes`: ['period', 'figure' ...]; the period box's script is Src/Shell/masthead.visual.js, another's
 *  Src/Shell/<name>.visual.js). A box without a script is left out, so its place stays unfilled. */
export function mastheadValues(map, boxes = []) {
  const m = map ?? {};
  const v = {
    title: String(m.title ?? ''), description: String(m.description ?? ''), prepared_by: String(m.prepared_by ?? ''), date: String(m.date ?? ''),
    logo: m.logo ? { html: `<img src="${String(m.logo).replace(/"/g, '&quot;')}" alt="">` } : '',
  };
  for (const b of boxes) v[b] = { html: `<span data-visual-file="${b === 'period' ? 'masthead' : b}.visual.js"></span>` };
  return v;
}

/** The frame's places: the masthead (already filled), the filters' place, and the two the page fills itself. */
export const FRAME_PLACES = ['masthead', 'controls', 'sections', 'footer'];
