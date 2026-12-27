import { useEffect, useState } from "react";
import { addSamplePage, listPages, readPhoto } from "../api.js";
import { shrinkPhoto } from "../shrinkPhoto.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import Notice from "../components/Notice.jsx";

export default function PagesScreen({ t, child, ready, onOpenPage, onOpenReport, onCheckText, onChildLost }) {
  const [pages, setPages] = useState(null);
  const [busy, setBusy] = useState(null); // null | "photo" | "sample"
  const [error, setError] = useState(null);

  function showError(err) {
    // The server no longer knows this child, so set up again.
    if (err.message === "child_not_found") return onChildLost();
    setError(err.message);
  }

  useEffect(() => {
    if (!ready) return;
    let current = true;
    listPages(child.id).then(
      (list) => current && setPages(list),
      (err) => current && showError(err)
    );
    return () => {
      current = false;
    };
  }, [ready, child.id]);

  async function run(kind, work) {
    setBusy(kind);
    setError(null);
    try {
      await work();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  }

  function choosePhoto(event) {
    const file = event.target.files[0];
    event.target.value = ""; // so the same photo can be chosen again
    if (!file) return;
    run("photo", async () => {
      const { pageId, text, photoHash } = await readPhoto(child.id, await shrinkPhoto(file));
      if (pageId) onOpenPage(pageId);
      else onCheckText(text, photoHash);
    });
  }

  const disabled = !ready || busy !== null;

  return (
    <div className="stack">
      <h2>{t.hello} <span translate="no">{child.name}</span> 👋</h2>

      <label className={`primary ${disabled ? "disabled" : ""}`}>
        📷 {t.addPhoto}
        <input type="file" accept="image/*" className="hidden-input" onChange={choosePhoto} disabled={disabled} />
      </label>
      <button
        className="secondary"
        disabled={disabled}
        onClick={() => run("sample", async () => onOpenPage((await addSamplePage(child.id)).id))}
      >
        📄 {t.useSample}
      </button>

      {busy === "photo" && <Notice icon="⏳" text={t.readingPhoto} voice="readingPhoto" listen={t.listen} />}
      {error && <ErrorNotice code={error} t={t} />}

      {pages?.length > 0 && (
        <>
          <h2>📚 {t.myPages}</h2>
          <ul className="pages">
            {pages.map((page) => (
              <li key={page.id}>
                <button onClick={() => onOpenPage(page.id)} disabled={busy !== null}>
                  <span className="page-title" lang="hi" translate="no">{page.title}</span>
                  <span className="page-count">{page.read === page.total ? "⭐" : "📖"} {page.read}/{page.total}</span>
                </button>
                {page.read > 0 && (
                  <button className="open-report" onClick={() => onOpenReport(page.id)} disabled={busy !== null} aria-label={t.report}>
                    📋
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
