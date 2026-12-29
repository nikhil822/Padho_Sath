import Icon from "./Icon.jsx";
import TapWord from "./TapWord.jsx";

// Every label has its own icon and underline, so colour is never the only signal.
const ICONS = { correct: "check", mismatch: "again", missed: "ring", uncertain: "minus" };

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
              <Icon name={ICONS[w.outcome]} label={labels[w.outcome]} />
              {w.longPause && <Icon name="clock" label={labels.longPause} />}
            </span>
          </li>
        ))}
      </ul>
      <ul className="legend">
        {shown.map((outcome) => (
          <li key={outcome} className={outcome}><Icon name={ICONS[outcome]} /> {labels[outcome]}</li>
        ))}
        {anyPause && <li><Icon name="clock" /> {labels.longPause}</li>}
      </ul>
    </>
  );
}
