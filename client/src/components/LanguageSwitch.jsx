import { LANGUAGES } from "../strings.js";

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
