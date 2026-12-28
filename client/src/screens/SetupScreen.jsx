import { useState } from "react";
import { addChild } from "../api.js";
import { clip } from "../strings.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import LanguageChoice from "../components/LanguageChoice.jsx";
import PlayButton from "../components/PlayButton.jsx";

export default function SetupScreen({ t, ready, onLanguage, onDone }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onDone(await addChild(name.trim(), t.lang));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <LanguageChoice label={`🗣️ ${t.parentLanguage}`} value={t.lang} onChange={onLanguage} />
      <label className="field">
        <span>🧒 {t.childName}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="off" />
        <small>{t.childNameHint}</small>
      </label>
      <section className="coach">
        <PlayButton sounds={[clip(t, "consent")]} label={t.listen} />
        <p>🔒 {t.consentIntro}</p>
        <ul className="consent">
          <li>🎤 {t.consentVoice}</li>
          <li>📷 {t.consentPhoto}</li>
          <li>🧒 {t.consentName}</li>
        </ul>
      </section>
      {error && <ErrorNotice code={error} t={t} />}
      <button className="primary" disabled={!ready || saving || !name.trim()}>✅ {t.agreeAndStart}</button>
    </form>
  );
}
