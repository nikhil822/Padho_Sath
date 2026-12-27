import { markPlayed } from "../api.js";
import PlayButton from "./PlayButton.jsx";

const mp3 = (base64) => `data:audio/mpeg;base64,${base64}`;

// The spoken message for the parent. The text is always Hindi for now.
export default function CoachCard({ coaching, attemptId, t }) {
  const { kind, text, audio, words } = coaching;
  return (
    <section className="coach" role="status">
      <PlayButton
        // If speech failed, a recorded clip still says to practise together.
        src={audio ? mp3(audio) : "/voice/practiseTogether.mp3"}
        label={t.listen}
        onPlayed={() => markPlayed(attemptId)}
      />
      {words.some((w) => w.audio) && (
        <div className="coach-words">
          {words.filter((w) => w.audio).map(({ word, audio: sound }) => (
            <PlayButton key={word} small src={mp3(sound)} label={`${t.listen}: ${word}`}>
              <span lang="hi" translate="no">{word}</span>
            </PlayButton>
          ))}
        </div>
      )}
      <p lang="hi" translate="no">{kind === "praise" ? "🌟" : "💛"} {text}</p>
    </section>
  );
}
