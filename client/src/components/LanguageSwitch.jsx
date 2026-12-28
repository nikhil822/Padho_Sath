import { LANGUAGES } from "../strings.js";

// The parent's language: all app text and all audio.

export default function LanguageSwitch({ lang, onChange, label }) {
  return (
    <div className="languages" role="group" aria-label={label} translate="no">
      {LANGUAGES.map(({ code, name }) => (
        <button key={code} lang={code} aria-pressed={lang === code} onClick={() => onChange(code)}>
          {name}
        </button>
      ))}
    </div>
  );
}
