import { useEffect, useRef, useState } from "react";
import { getCoaching, prepareCoaching, sendReading } from "../api.js";
import { useRecorder } from "../useRecorder.js";
import { useWordSound } from "../useWordSound.js";
import CoachCard from "../components/CoachCard.jsx";
import ErrorNotice from "../components/ErrorNotice.jsx";
import Notice from "../components/Notice.jsx";
import ReviewSteps from "../components/ReviewSteps.jsx";
import TapWord from "../components/TapWord.jsx";
import WordResults from "../components/WordResults.jsx";

const LOADING = "loading";

// coaching: null | "loading" | "failed" | the reply from /api/coach
function ResultNotices({ result, coaching, bookLang, t }) {
  if (result.uncertain) {
    const voice = result.reason === "no_speech" ? "noSpeech" : "unclear";
    return <Notice icon="👂" text={t[voice]} voice={voice} t={t} />;
  }
  if (coaching === LOADING) return <Notice icon="⏳" text={t.preparing} />;
  if (coaching?.kind === "praise" || coaching?.kind === "coach") {
    return <CoachCard coaching={coaching} attemptId={result.attemptId} bookLang={bookLang} t={t} />;
  }

  // Either a first mismatch, or coaching couldn't be loaded.
  const words = result.words
    .filter((w) => w.outcome === "mismatch" || w.outcome === "missed")
    .map((w) => w.word.replace(/[।॥?!.,“”"]/g, ""))
    .join(", ");
  if (!words) return <Notice icon="🌟" text={t.wellRead} />;
  const missed = result.words.some((w) => w.outcome === "missed");
  return (
    <Notice
      icon="💪"
      text={<>{t.tryAgain} <span lang={bookLang} translate="no">{words}</span></>}
      voice={missed ? "practiseTogether" : "retry"}
      t={t}
    />
  );
}

// load: returns { sentences }, from a page or from the words due for review.
export default function ReadScreen({ t, child, ready, load, skip, finishLabel, onFinish }) {
  const [sentences, setSentences] = useState(null);
  const [index, setIndex] = useState(0);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [coaching, setCoaching] = useState(null);
  const [error, setError] = useState(null);
  const latest = useRef(null); // the attempt on screen, so late coaching can be ignored

  useEffect(() => {
    if (!ready) return;
    let current = true;
    load().then(
      (page) => {
        if (!current) return;
        setSentences(page.sentences);
        // Carry on from the first sentence that hasn't been read.
        setIndex(Math.max(0, page.sentences.findIndex((s) => !s.read)));
      },
      (err) => current && setError(err.message)
    );
    return () => {
      current = false;
    };
  }, [ready]); // App gives each page its own key, so `load` never changes

  const sentence = sentences?.[index];
  const sound = useWordSound(child.id);

  useEffect(() => {
    if (sentence) prepareCoaching(sentence.id);
  }, [sentence?.id, t.lang]);

  const recorder = useRecorder({
    onError: setError,
    onDone: async (audio) => {
      setSending(true);
      try {
        const reading = await sendReading(sentence.id, audio, skip);
        setResult(reading);
        if (!reading.uncertain) coach(reading.attemptId);
      } catch (err) {
        setError(err.message);
      } finally {
        setSending(false);
      }
    },
  });

  // Ready before the parent taps play.
  async function coach(attemptId) {
    latest.current = attemptId;
    setCoaching(LOADING);
    const reply = await getCoaching(attemptId).catch(() => "failed");
    if (latest.current === attemptId) setCoaching(reply);
  }

  if (!sentence) return error ? <ErrorNotice code={error} t={t} /> : <Notice icon="📖" text={t.opening} />;

  const recording = recorder.status === "recording";
  const busy = sending || recorder.status !== "idle";
  const last = index === sentences.length - 1;
  // Not while recording, or the microphone would hear it.
  const tap = { sound, disabled: !ready || busy, t };

  function clear() {
    latest.current = null;
    sound.stop();
    setResult(null);
    setCoaching(null);
    setError(null);
  }

  function toggle() {
    if (recording) return recorder.stop();
    clear();
    recorder.start();
  }

  function move(step) {
    clear();
    setIndex(index + step);
  }

  let buttonText = t.start;
  if (recording) buttonText = t.stop;
  else if (sending) buttonText = t.sending;
  else if (result || error) buttonText = t.again;

  return (
    <div className="stack">
      <nav className="steps" aria-label={t.sentence}>
        <button onClick={() => move(-1)} disabled={busy || index === 0} aria-label={t.previous}>◀</button>
        <span>{index + 1} / {sentences.length}</span>
        <button onClick={() => (last ? onFinish() : move(1))} disabled={busy} aria-label={last ? finishLabel : t.next}>
          {last ? "🏁" : "▶"}
        </button>
      </nav>

      <section className="card" aria-live="polite">
        {result && !result.uncertain ? (
          <WordResults words={result.words} labels={t.labels} lang={sentence.bookLang} tap={tap} />
        ) : (
          <p className="sentence tappable" lang={sentence.bookLang} translate="no">
            {sentence.text.split(/\s+/).map((word, i) => (
              <TapWord key={i} index={i} lang={sentence.bookLang} {...tap}>{word}</TapWord>
            ))}
          </p>
        )}
        <p className="hint tap-hint">👆🔊 {t.tapWord}</p>
      </section>

      {result && <ResultNotices result={result} coaching={coaching} bookLang={sentence.bookLang} t={t} />}
      {result?.reviews?.length > 0 && <ReviewSteps reviews={result.reviews} lang={sentence.bookLang} t={t} />}
      {error && <ErrorNotice code={error} t={t} />}

      <div className="actions">
        {result && !result.uncertain && (
          <button className="secondary" onClick={() => (last ? onFinish() : move(1))} disabled={busy}>
            {last ? `🏁 ${finishLabel}` : `▶ ${t.next}`}
          </button>
        )}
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
