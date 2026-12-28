import PlayButton from "./PlayButton.jsx";

// words: [{ word, audio }]. A word with no sound is shown as plain text.
export default function WordButtons({ words, lang, t }) {
  return (
    <div className="word-buttons" lang={lang} translate="no">
      {words.map(({ word, audio }) =>
        audio ? (
          <PlayButton key={word} small sounds={[audio]} label={`${t.listen}: ${word}`}>{word}</PlayButton>
        ) : (
          <span key={word} className="plain-word">{word}</span>
        )
      )}
    </div>
  );
}
