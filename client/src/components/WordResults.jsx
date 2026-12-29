import TapWord from "./TapWord.jsx";

// Every label has its own icon and underline, so colour is never the only signal.
const ICONS = { correct: "✓", mismatch: "↻", missed: "○", uncertain: "–" };

// tap: what TapWord needs, if the words can be tapped to hear them.
export default function WordResults({ words, labels, lang, tap }) {
  const shown = Object.keys(ICONS).filter((outcome) => words.some((w) => w.outcome === outcome));
  const anyPause = words.some((w) => w.longPause);

  return (
    <>
      <ul className="words" lang={lang} translate="no">
        {words.map((w, i) => (
          <li key={i} className={`word ${w.outcome}`}>
            {tap ? (
              <TapWord index={i} lang={lang} {...tap}>{w.word}</TapWord>
            ) : (
              <span className="word-text">{w.word}</span>
            )}
            <span className="word-icon">
              <span role="img" aria-label={labels[w.outcome]}>{ICONS[w.outcome]}</span>
              {w.longPause && <span role="img" aria-label={labels.longPause}> ⏱</span>}
            </span>
          </li>
        ))}
      </ul>
      <ul className="legend">
        {shown.map((outcome) => (
          <li key={outcome}><b aria-hidden="true">{ICONS[outcome]}</b> {labels[outcome]}</li>
        ))}
        {anyPause && <li><b aria-hidden="true">⏱</b> {labels.longPause}</li>}
      </ul>
    </>
  );
}
