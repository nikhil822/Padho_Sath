import { useEffect, useRef } from "react";
import { markPlayed } from "../api.js";
import { bringIntoView } from "../motion.js";
import { clip } from "../strings.js";
import Icon from "./Icon.jsx";
import PlayButton from "./PlayButton.jsx";
import WordButtons from "./WordButtons.jsx";

// The spoken message for the parent, in their language. bookLang: the language of the words.
export default function CoachCard({ coaching, attemptId, bookLang, t }) {
  const { kind, text, audio, words } = coaching;
  const card = useRef(null);

  // On a small phone the play button can be below the screen, so bring it into view.
  useEffect(() => {
    bringIntoView(card.current);
  }, []);

  return (
    <section className={`coach ${kind}`} role="status" ref={card}>
      <PlayButton
        // If speech failed, a recorded clip still says to practise together.
        sounds={audio ?? [clip(t, "practiseTogether")]}
        label={t.listen}
        onPlayed={() => markPlayed(attemptId)}
      />
      <WordButtons words={words} lang={bookLang} t={t} />
      <p lang={t.lang} translate="no"><Icon name={kind === "praise" ? "star" : "heart"} /> {text}</p>
    </section>
  );
}
