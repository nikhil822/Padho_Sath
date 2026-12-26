// Every label has its own icon and underline, so colour is never the only signal.
const ICONS = { correct: "✓", close: "≈", different: "↻", missed: "○", unchecked: "–" };

export default function WordResults({ words, labels }) {
  const shown = Object.keys(ICONS).filter((label) => words.some((w) => w.label === label));
  const anyPause = words.some((w) => w.longPause);

  return (
    <>
      <ul className="words" lang="hi" translate="no">
        {words.map((w, i) => (
          <li key={i} className={`word ${w.label}`}>
            <span className="word-text">{w.word}</span>
            <span className="word-icon">
              <span role="img" aria-label={labels[w.label]}>{ICONS[w.label]}</span>
              {w.longPause && <span role="img" aria-label={labels.longPause}> ⏱</span>}
            </span>
          </li>
        ))}
      </ul>
      <ul className="legend">
        {shown.map((label) => (
          <li key={label}><b aria-hidden="true">{ICONS[label]}</b> {labels[label]}</li>
        ))}
        {anyPause && <li><b aria-hidden="true">⏱</b> {labels.longPause}</li>}
      </ul>
    </>
  );
}
