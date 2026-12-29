import Icon from "./Icon.jsx";

const ICONS = { loading: "wait", playing: "sound", failed: "mute" };

// One word of the sentence that can be tapped to hear it.
export default function TapWord({ children, index, sound, lang, disabled, t }) {
  const status = sound.word?.index === index ? sound.word.status : null;
  const text = children.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "");
  if (!/\p{L}/u.test(text)) return <span className="word-text">{children}</span>; // a number or a dash
  return (
    <button
      type="button"
      className={`word-text tap-word ${status ?? ""}`}
      onClick={() => sound.say(index, text, lang)}
      disabled={disabled}
      aria-label={`${t.listen}: ${text}`}
    >
      {children}
      {status && <span className="tap-icon"><Icon name={ICONS[status]} /></span>}
    </button>
  );
}
