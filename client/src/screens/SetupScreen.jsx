import { useState } from "react";
import { addChild } from "../api.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import Notice from "../components/Notice.jsx";

export default function SetupScreen({ t, lang, ready, onDone }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onDone(await addChild(name.trim(), `${lang}-IN`));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <label className="field">
        <span>🧒 {t.childName}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="off" />
        <small>{t.childNameHint}</small>
      </label>
      <Notice icon="🔒" text={t.consentIntro}>
        <ul className="consent">
          <li>🎤 {t.consentVoice}</li>
          <li>📷 {t.consentPhoto}</li>
        </ul>
      </Notice>
      {error && <ErrorNotice code={error} t={t} />}
      <button className="primary" disabled={!ready || saving || !name.trim()}>✅ {t.agreeAndStart}</button>
    </form>
  );
}
