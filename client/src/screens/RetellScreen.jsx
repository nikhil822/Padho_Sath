import { useEffect, useRef, useState } from "react";
import { sendRetelling } from "../api.js";
import { bringIntoView } from "../motion.js";
import { clip } from "../strings.js";
import { useRecorder } from "../useRecorder.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import Notice from "../components/Notice.jsx";
import PlayButton from "../components/PlayButton.jsx";

// The child says what the page was about. The parent then gets one question to ask.
export default function RetellScreen({ t, ready, pageId, onHome }) {
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const card = useRef(null);

  const recorder = useRecorder({
    onError: setError,
    onDone: async (audio) => {
      setSending(true);
      try {
        setResult(await sendRetelling(pageId, audio));
      } catch (err) {
        setError(err.message);
      } finally {
        setSending(false);
      }
    },
  });

  // The play button can be below the screen on a small phone.
  useEffect(() => {
    bringIntoView(card.current);
  }, [result]);

  const recording = recorder.status === "recording";

  function toggle() {
    if (recording) return recorder.stop();
    setResult(null);
    setError(null);
    recorder.start();
  }

  let buttonText = t.startRetell;
  if (recording) buttonText = t.stopRetell;
  else if (sending) buttonText = t.sending;
  else if (result || error) buttonText = t.retellAgain;

  return (
    <div className="stack">
      <h2>🗣️ {t.retell}</h2>
      {!result && <Notice icon="📕" text={t.retellPrompt} voice="retellPrompt" t={t} />}
      {result && !result.heard && <Notice icon="👂" text={t.retellNoSpeech} voice="retellNoSpeech" t={t} />}
      {result?.heard && (
        <>
          <section className="coach" role="status" ref={card}>
            <PlayButton sounds={result.audio ?? [clip(t, "askMore")]} label={t.listen} />
            <p lang={t.lang} translate="no">💬 {result.text}</p>
          </section>
          {result.remembered.length > 0 && (
            <section className="report-list improved">
              <h3>⭐ {t.youRemembered}</h3>
              <ul className="remembered" lang={result.bookLang} translate="no">
                {result.remembered.map((sentence) => <li key={sentence}>{sentence}</li>)}
              </ul>
            </section>
          )}
        </>
      )}
      {error && <ErrorNotice code={error} t={t} />}

      <div className="actions">
        {result?.heard && <button className="secondary" onClick={onHome}>🏠 {t.myPages}</button>}
        <button
          className={`primary ${recording ? "recording" : ""}`}
          onClick={toggle}
          disabled={!ready || sending || recorder.status === "starting"}
        >
          <span aria-hidden="true">{recording ? "⏹" : sending ? "⏳" : "🎤"}</span>
          {buttonText}
        </button>
      </div>
    </div>
  );
}
