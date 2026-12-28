// When each reviewed word comes back. reviews: [{ word, days, done }]
export default function ReviewSteps({ reviews, lang, t }) {
  return (
    <ul className="review-steps" role="status">
      {reviews.map(({ word, days, done }) => (
        <li key={word}>
          <span aria-hidden="true">{done ? "🏆" : days > 1 ? "⭐" : "🔁"}</span>
          <b lang={lang} translate="no">{word}</b>
          <span>{done ? t.wordLearned : days > 1 ? t.backInDays(days) : t.backTomorrow}</span>
        </li>
      ))}
    </ul>
  );
}
