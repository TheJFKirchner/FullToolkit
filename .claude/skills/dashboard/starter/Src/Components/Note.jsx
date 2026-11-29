import { renderNote } from '../Lib/format.js';
import { devKit } from '../Lib/devkit.js';

const Segments = ({ segments }) =>
  segments.map((s, i) => (s.missing ? <mark key={i} className="missing">{s.text}</mark> : <span key={i}>{s.text}</span>));

/** A section's note with live numbers: metrics = its analytic's "metrics" for the current filters. */
export default function Note({ markdown, metrics, code = false, label = '' }) {
  const K = import.meta.env.DEV ? devKit() : null;   // the author's dev page marks each sentence; code: the note is a function
  if (K) return <K.Note markdown={markdown} metrics={metrics} code={code} label={K.sectionLabel(label)} />;
  const { blocks } = renderNote(markdown, metrics ?? {});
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
