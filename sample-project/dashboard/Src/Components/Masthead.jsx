// The page top: the dashboard's copy of a library masthead (Src/Shell/masthead.jsx, npm run masthead -- <MH id>),
// its spots filled from dashboard.config.json:
//   title        the dashboard's title (required)
//   description  one or two lines on what it answers
//   preparedBy   who made it
//   date         when it was made or updated          e.g. "{updated}"
//   period       the data's period                    e.g. "Data through {asOf}"
//   logo         an image file in Assets/ ("Assets/logo.svg"), or "copy" to keep the copy's own markup
// date and period may follow the data: {asOf} the latest data date ("Jun 30, 2026"), {asOfMonth} ("June 2026"),
// {updated} the day the data was pulled, {today}. A field that is empty, or names a date the data does not have yet,
// leaves its spot empty, and the masthead closes up around it (the copy's CSS).
// A masthead with a chips place (MH-01) gets the chips of the filters in force there.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as copy from '../Shell/masthead.jsx';
import { formatDate, todayIso } from '../Lib/dates.js';

const logos = import.meta.glob('../../Assets/*.{svg,png,jpg,jpeg,gif,webp}', { eager: true, query: '?url', import: 'default' });
const SPOTS = { title: 'title', description: 'description', 'prepared-by': 'preparedBy', date: 'date', period: 'period' };

/** "Data through {asOf}" with { asOf: '2026-06-30' } -> "Data through Jun 30, 2026"; '' when a date is not known. */
export function fillField(text, dates) {
  if (text === undefined || text === null) return '';
  let missing = false;
  const out = String(text).replace(/\{(asOf|asOfMonth|updated|today)\}/g, (_, k) => {
    const iso = k === 'today' ? todayIso() : k === 'updated' ? dates.updated : dates.asOf;
    if (!iso) {
      missing = true;
      return '';
    }
    if (k === 'asOfMonth') {
      const [y, m] = iso.slice(0, 7).split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    }
    return formatDate(iso);
  });
  return missing ? '' : out.trim();
}

function logoUrl(logo) {
  if (!logo || logo === 'copy') return null;
  if (/^(data:|https?:)/.test(logo)) return logo;
  const name = String(logo).replace(/\\/g, '/').replace(/^\.?\/?/, '');
  return logos[`../../${name}`] ?? logos[`../../Assets/${name.split('/').pop()}`] ?? null;
}

/** fields: { title, description, preparedBy, date, period, logo }; dates: { asOf, updated }; chips: the chips node. */
export default function Masthead({ fields, dates, chips }) {
  const html = useMemo(() => {
    const doc = new DOMParser().parseFromString(`<body>${copy.html}</body>`, 'text/html');
    for (const el of doc.querySelectorAll('[data-spot]')) {
      const spot = el.getAttribute('data-spot');
      if (spot === 'logo') {
        if (fields.logo === 'copy') continue;
        const url = logoUrl(fields.logo);
        el.textContent = '';
        if (url) el.appendChild(Object.assign(doc.createElement('img'), { src: url, alt: fields.logoAlt ?? '' }));
        continue;
      }
      if (SPOTS[spot]) el.textContent = fillField(fields[SPOTS[spot]], dates);
    }
    return doc.body.innerHTML;
  }, [fields, dates]);
  const box = useRef(null);
  const [place, setPlace] = useState(null);
  useLayoutEffect(() => setPlace(box.current?.querySelector('[data-chips]') ?? null), [html]);

  return (
    <>
      <style href={`masthead-${copy.use}`} precedence="default">{copy.css}</style>
      <div data-item={copy.use} className="masthead" ref={box} dangerouslySetInnerHTML={{ __html: html }} />
      {place && chips && createPortal(chips, place)}
    </>
  );
}

/** Does the masthead have a place for the chips of the filters in force? */
export const hasChipsPlace = /data-chips/.test(copy.html);
