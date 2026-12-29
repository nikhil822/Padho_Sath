import { LANGUAGES } from "../strings.js";

// Big buttons. The letter helps someone who can't read the language's name.
export default function LanguageChoice({ label, value, onChange, disabled, children, languages = LANGUAGES }) {
  return (
    <section className="language-choice" role="group" aria-label={label}>
      <div className="title-row">
        <h2>{label}</h2>
        {children}
      </div>
      <div className="language-buttons" translate="no">
        {languages.map(({ code, name, letter }) => (
          <button type="button" key={code} lang={code} aria-pressed={value === code} onClick={() => onChange(code)} disabled={disabled}>
            <span aria-hidden="true">{value === code ? "✓" : letter}</span> {name}
          </button>
        ))}
      </div>
    </section>
  );
}
