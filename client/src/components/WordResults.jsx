// Every label has its own icon and underline, so colour is never the only signal.
const LABELS = {
  correct: { icon: "✓", text: "सही" },
  close: { icon: "≈", text: "लगभग, एक बार और" },
  different: { icon: "↻", text: "फिर से पढ़ें" },
  missed: { icon: "○", text: "छूट गया" },
  unchecked: { icon: "–", text: "जाँचा नहीं" },
};

export default function WordResults({ words }) {
  const shown = Object.keys(LABELS).filter((label) => words.some((w) => w.label === label));
  const anyPause = words.some((w) => w.longPause);

  return (
    <>
      <ul className="words">
        {words.map((w, i) => (
          <li key={i} className={`word ${w.label}`}>
            <span className="word-text">{w.word}</span>
            <span className="word-icon">
              <span role="img" aria-label={LABELS[w.label].text}>{LABELS[w.label].icon}</span>
              {w.longPause && <span role="img" aria-label="यहाँ रुके"> ⏱</span>}
            </span>
          </li>
        ))}
      </ul>
      <ul className="legend">
        {shown.map((label) => (
          <li key={label}><b aria-hidden="true">{LABELS[label].icon}</b> {LABELS[label].text}</li>
        ))}
        {anyPause && <li><b aria-hidden="true">⏱</b> यहाँ रुके</li>}
      </ul>
    </>
  );
}
