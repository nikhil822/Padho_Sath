import { useState } from "react";
import { addPage } from "../api.js";
import ErrorNotice from "../components/ErrorNotice.jsx";

export default function CheckTextScreen({ t, child, ready, text, photoHash, onSaved }) {
  const [draft, setDraft] = useState(text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      onSaved((await addPage(child.id, draft, photoHash)).id);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <h2>🔍 {t.checkText}</h2>
      <p className="hint">{t.checkTextHint}</p>
      <textarea
        aria-label={t.checkText}
        lang="hi"
        translate="no"
        value={draft}
        maxLength={5000}
        onChange={(e) => setDraft(e.target.value)}
      />
      {error && <ErrorNotice code={error} t={t} />}
      <button className="primary sticky" onClick={save} disabled={!ready || saving || !draft.trim()}>
        👍 {t.looksGood}
      </button>
    </div>
  );
}
