import Notice from "./Notice.jsx";

// Words due for review, on the home screen. reviews: { due, waiting, learned }
export default function ReviewPanel({ reviews, skip, disabled, onStart, onSkip, t }) {
  const { due, waiting, learned } = reviews;
  if (!due && !waiting && !learned) return null;

  return (
    <section className="review-panel">
      <h2>🔁 {t.wordReview} {learned > 0 && <span className="learned">🏆 {learned} {t.learned}</span>}</h2>
      {due > 0 && (
        <>
          <Notice icon="👋" text={t.reviewsDue} voice="reviewsDue" t={t} />
          <button className="primary" onClick={onStart} disabled={disabled}>🔁 {t.startReview} ({due})</button>
        </>
      )}
      {!due && waiting > 0 && <Notice icon="🗓️" text={t.reviewsWaiting} voice="reviewsWaiting" t={t} />}
      {waiting > 0 && (
        <button className="demo" onClick={onSkip} disabled={disabled}>
          ⏩ {t.demoSkip} {skip > 0 && `(+${skip})`}
        </button>
      )}
    </section>
  );
}
