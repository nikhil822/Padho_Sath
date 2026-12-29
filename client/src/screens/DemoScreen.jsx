import { useState } from "react";
import { clip } from "../strings.js";
import PlayButton from "../components/PlayButton.jsx";
import WordResults from "../components/WordResults.jsx";

// A saved example. No name, no microphone and no calls to the server or to Sarvam.
export default function DemoScreen({ t, onStart }) {
  const [step, setStep] = useState(0);
  const { demo } = t;
  const lang = demo.lang ?? t.lang; // the example book's language
  const sentence = demo.words.join(" ");

  const steps = [
    { clips: ["demoPhoto"], text: demo.photo, picture: <p className="sentence" lang={lang}>📷 {sentence}</p> },
    { clips: ["demoRead", "demoChild"], text: demo.read, picture: <p className="sentence" lang={lang}>🗣️ {sentence}</p> },
    {
      clips: ["demoCoach", "demoMessage"],
      text: demo.coach,
      picture: (
        <>
          <WordResults
            words={demo.words.map((word, i) => ({ word, outcome: i === demo.missed ? "missed" : "correct", longPause: false }))}
            labels={t.labels}
            lang={lang}
          />
          <p className="demo-message">💛 {demo.message}</p>
        </>
      ),
    },
    {
      clips: ["demoReview"],
      text: demo.review,
      picture: (
        <ol className="demo-days">
          {[1, 3, 7].map((days) => <li key={days}><span aria-hidden="true">⭐</span> {demo.days(days)}</li>)}
        </ol>
      ),
    },
  ];
  const { clips, text, picture } = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className="stack two-part demo-steps">
      <div className="title-row">
        <h2>👀 {demo.title}</h2>
        <span className="demo-count">{step + 1} / {steps.length}</span>
      </div>
      <section className="coach">
        <PlayButton key={step} sounds={clips.map((name) => clip(t, name))} label={t.listen} />
        <p aria-live="polite">{text}</p>
      </section>
      <section className="card part" translate="no">{picture}</section>
      <div className="actions">
        {last ? (
          <button className="primary" onClick={onStart}>🚀 {t.begin}</button>
        ) : (
          <button className="primary" onClick={() => setStep(step + 1)}>▶ {demo.next}</button>
        )}
      </div>
    </div>
  );
}
