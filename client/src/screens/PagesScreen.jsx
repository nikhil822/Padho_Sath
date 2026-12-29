import { useEffect, useState } from "react";
import { addSamplePage, getReviews, listPages, readPhotos } from "../api.js";
import { shrinkPhoto } from "../shrinkPhoto.js";
import { BOOK_LANGUAGES, clip } from "../strings.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import LanguageChoice from "../components/LanguageChoice.jsx";
import Notice from "../components/Notice.jsx";
import PhotoTray from "../components/PhotoTray.jsx";
import PlayButton from "../components/PlayButton.jsx";
import ReviewPanel from "../components/ReviewPanel.jsx";

const BOOK_KEY = "padhosath-book-language";
const MAX_PHOTOS = 5; // in one lesson. The server checks this too.

export default function PagesScreen({ t, child, ready, skip, onSkip, onReview, onOpenPage, onOpenReport, onCheckText, onChildLost }) {
  const [pages, setPages] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [bookLang, setBookLang] = useState(() => (localStorage.getItem(BOOK_KEY) === "en-IN" ? "en-IN" : "hi-IN"));
  const [photos, setPhotos] = useState([]); // chosen for the next lesson, not sent yet
  const [problem, setProblem] = useState(null); // the number of a photo that couldn't be read
  const [busy, setBusy] = useState(null); // null | "shrinking" | "reading" | "sample"
  const [error, setError] = useState(null);

  function showError(err) {
    // The server no longer knows this child, so set up again.
    if (err.message === "child_not_found") return onChildLost();
    setError(err.message);
    if (err.message === "photo_unreadable") setProblem(err.photo ?? null);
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

  useEffect(() => {
    if (!ready) return;
    let current = true;
    getReviews(child.id, skip).then(
      (reply) => current && setReviews(reply),
      (err) => current && showError(err)
    );
    return () => {
      current = false;
    };
  }, [ready, child.id, skip]);

  async function run(kind, work) {
    setBusy(kind);
    setError(null);
    setProblem(null);
    try {
      await work();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  }

  function choosePhotos(event) {
    const files = [...event.target.files];
    event.target.value = ""; // so the same photo can be chosen again
    if (!files.length) return;
    run("shrinking", async () => {
      const room = MAX_PHOTOS - photos.length;
      // One at a time: big photos together could use up a phone's memory.
      for (const file of files.slice(0, room)) {
        const small = await shrinkPhoto(file);
        setPhotos((chosen) => [...chosen, small]);
      }
      if (files.length > room) throw new Error("too_many_photos");
    });
  }

  function chooseBookLang(next) {
    localStorage.setItem(BOOK_KEY, next);
    setBookLang(next);
  }

  function changePhotos(next) {
    setPhotos(next);
    setProblem(null);
    setError(null);
  }

  const readLesson = () =>
    run("reading", async () => {
      const { pageId, text, photoHash } = await readPhotos(child.id, bookLang, photos);
      if (pageId) onOpenPage(pageId);
      else onCheckText({ text, bookLang, photoHash });
    });

  const disabled = !ready || busy !== null;

  return (
    <div className="stack two-part home">
      <h2>{t.hello} <span translate="no">{child.name}</span> 👋</h2>

      <div className="add-page">
        <LanguageChoice label={`📖 ${t.bookLanguage}`} languages={BOOK_LANGUAGES} value={bookLang} onChange={chooseBookLang} disabled={disabled}>
          <PlayButton sounds={[clip(t, "bookLanguage")]} label={t.listen} />
        </LanguageChoice>

        {photos.length > 0 && (
          <PhotoTray photos={photos} problem={problem} disabled={disabled} onChange={changePhotos} t={t} />
        )}
        {photos.length < MAX_PHOTOS && (
          <label className={`${photos.length ? "secondary" : "primary"} ${disabled ? "disabled" : ""}`}>
            📷 {photos.length ? t.addAnotherPhoto : t.addPhoto}
            <input type="file" accept="image/*" multiple className="hidden-input" onChange={choosePhotos} disabled={disabled} />
          </label>
        )}
        {photos.length > 0 && (
          <button className="primary" onClick={readLesson} disabled={disabled}>✅ {t.readPhotos}</button>
        )}
        {photos.length === 0 && (
          <button
            className="secondary"
            disabled={disabled}
            onClick={() => run("sample", async () => onOpenPage((await addSamplePage(child.id, bookLang)).id))}
          >
            📄 {t.useSample}
          </button>
        )}

        {busy === "reading" && <Notice icon="⏳" text={t.readingPhoto} voice="readingPhoto" t={t} />}
        {error && <ErrorNotice code={error} t={t} />}
      </div>

      <div className="part">
        {reviews && photos.length === 0 && (
          <ReviewPanel reviews={reviews} skip={skip} disabled={disabled} onStart={onReview} onSkip={onSkip} t={t} />
        )}

        {pages?.length > 0 && (
          <>
            <h2>📚 {t.myPages}</h2>
            <ul className="pages">
              {pages.map((page) => (
                <li key={page.id}>
                  <button onClick={() => onOpenPage(page.id)} disabled={busy !== null}>
                    <span className="page-title" lang={page.bookLang} translate="no">{page.title}</span>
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
    </div>
  );
}
