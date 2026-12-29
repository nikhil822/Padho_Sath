import { useEffect, useState } from "react";
import { addPage, splitText } from "../api.js";
import { clip } from "../strings.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import Notice from "../components/Notice.jsx";
import SentencePlayer from "../components/SentencePlayer.jsx";

// The scanned text, read aloud so a parent who can't read can check it. Editing is optional.
export default function CheckTextScreen({ t, child, ready, text, bookLang, photoHash, onSaved }) {
  const [draft, setDraft] = useState(text);
  const [sentences, setSentences] = useState(null); // null while they load
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!ready || editing) return;
    let current = true;
    splitText(draft).then(
      (reply) => current && setSentences(reply.sentences),
      (err) => {
        if (!current) return;
        setError(err.message);
        setEditing(true); // the text can still be fixed and saved
      }
    );
    return () => {
      current = false;
    };
  }, [ready, editing]);

  function edit() {
    setError(null);
    setSentences(null);
    setEditing(true);
  }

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
      <h2>🔍 {t.checkText}</h2>
      {editing && (
        <>
          <p className="hint">{t.editHint}</p>
          <textarea
            aria-label={t.editHint}
            lang={bookLang}
            translate="no"
            value={draft}
            maxLength={12000}
            onChange={(e) => setDraft(e.target.value)}
          />
        </>
      )}
      {!editing && !sentences && <Notice icon="⏳" text={t.opening} />}
      {!editing && sentences && (
        <>
          <SentencePlayer sentences={sentences} lang={bookLang} childId={child.id} intro={clip(t, "checkText")} t={t} />
          <button className="edit-text" onClick={edit} disabled={saving}>✏️ {t.editText}</button>
        </>
      )}
      {error && <ErrorNotice code={error} t={t} />}
      <div className="actions">
        {editing ? (
          <button className="primary" onClick={() => { setError(null); setEditing(false); }} disabled={!ready || !draft.trim()}>
            🔊 {t.listenAgain}
          </button>
        ) : (
          <button className="primary" onClick={save} disabled={!ready || saving || !sentences}>
            👍 {t.looksGood}
          </button>
        )}
      </div>
    </div>
  );
}
