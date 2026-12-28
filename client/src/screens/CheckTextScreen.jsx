import { useState } from "react";
import { addPage } from "../api.js";
import { clip } from "../strings.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import PlayButton from "../components/PlayButton.jsx";

export default function CheckTextScreen({ t, child, ready, text, bookLang, photoHash, onSaved }) {
  const [draft, setDraft] = useState(text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      onSaved((await addPage(child.id, { bookLang, text: draft, photoHash })).id);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <div className="title-row">
        <h2>🔍 {t.checkText}</h2>
        <PlayButton sounds={[clip(t, "checkText")]} label={t.listen} />
      </div>
      <p className="hint">{t.checkTextHint}</p>
      <textarea
        aria-label={t.checkText}
        lang={bookLang}
        translate="no"
        value={draft}
        maxLength={12000}
        onChange={(e) => setDraft(e.target.value)}
      />
      {error && <ErrorNotice code={error} t={t} />}
      <button className="primary sticky" onClick={save} disabled={!ready || saving || !draft.trim()}>
        👍 {t.looksGood}
      </button>
    </div>
  );
}
