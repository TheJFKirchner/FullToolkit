import { renderNote } from '../Lib/format.js';
import { NOTES } from '../Lib/commentary.js';

// [[C1]] -> a hand-written note's words (commentary.json), kept out of the {metric|format} filling
const GATE = /(C\d+)/;
const gate = (md) => String(md).replace(/\[\[(C\d+)\]\]/g, (m, id) => (NOTES[id] ? `${id}` : m));

const Segments = ({ segments }) =>
  segments.map((s, i) => {
    if (s.missing) return <mark key={i} className="missing">{s.text}</mark>;
    return <span key={i}>{String(s.text).split(/(C\d+)/).map((p, j) => { const m = GATE.exec(p); return m ? <span key={j}>{NOTES[m[1]].commentary}</span> : p; })}</span>;
  });

/** A section's note with live numbers: metrics = its analytic's "metrics" for the current filters. */
export default function Note({ markdown, metrics }) {
  const { blocks } = renderNote(gate(markdown), metrics ?? {});
  return (
    <div className="note">
      {blocks.map((b, i) =>
        b.type === 'list' ? (
          <ul key={i}>{b.items.map((segs, j) => <li key={j}><Segments segments={segs} /></li>)}</ul>
        ) : (
          <p key={i}><Segments segments={b.segments} /></p>
        ),
      )}
    </div>
  );
}
