import { useEffect, useRef } from "react";
import { markPlayed } from "../api.js";
import PlayButton from "./PlayButton.jsx";
import WordButtons from "./WordButtons.jsx";

// The spoken message for the parent. The text is always Hindi for now.
export default function CoachCard({ coaching, attemptId, t }) {
  const { kind, text, audio, words } = coaching;
  const card = useRef(null);

  // On a small phone the play button can be below the screen, so bring it into view.
  useEffect(() => {
    card.current.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return (
    <section className="coach" role="status" ref={card}>
      <PlayButton
        // If speech failed, a recorded clip still says to practise together.
        sounds={audio ?? ["/voice/practiseTogether.mp3"]}
        label={t.listen}
        onPlayed={() => markPlayed(attemptId)}
      />
      <WordButtons words={words} t={t} />
      <p lang="hi" translate="no">{kind === "praise" ? "🌟" : "💛"} {text}</p>
    </section>
  );
}
