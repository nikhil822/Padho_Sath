import { useEffect, useRef, useState } from "react";
import { getCoaching, prepareCoaching, sendReading } from "../api.js";
import { useRecorder } from "../useRecorder.js";
import { useWordSound } from "../useWordSound.js";
import CoachCard from "../components/CoachCard.jsx";
import ErrorNotice from "../components/ErrorNotice.jsx";
import Icon from "../components/Icon.jsx";
import Notice from "../components/Notice.jsx";
import ReviewSteps from "../components/ReviewSteps.jsx";
import TapWord from "../components/TapWord.jsx";
import WordResults from "../components/WordResults.jsx";

const LOADING = "loading";

// coaching: null | "loading" | "failed" | the reply from /api/coach
function ResultNotices({ result, coaching, bookLang, t }) {
  if (result.uncertain) {
    const voice = result.reason === "no_speech" ? "noSpeech" : "unclear";
    return <Notice icon="ear" text={t[voice]} voice={voice} t={t} />;
  }
  if (coaching === LOADING) return <Notice icon="wait" text={t.preparing} />;
  if (coaching?.kind === "praise" || coaching?.kind === "coach") {
    return <CoachCard coaching={coaching} attemptId={result.attemptId} bookLang={bookLang} t={t} />;
  }

  // Either a first mismatch, or coaching couldn't be loaded.
  const words = result.words
    .filter((w) => w.outcome === "mismatch" || w.outcome === "missed")
    .map((w) => w.word.replace(/[।॥?!.,“”"]/g, ""))
    .join(", ");
  if (!words) return <Notice icon="star" text={t.wellRead} />;
  const missed = result.words.some((w) => w.outcome === "missed");
  return (
    <Notice
      icon="again"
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

  if (!sentence) return error ? <ErrorNotice code={error} t={t} /> : <Notice icon="book" text={t.opening} />;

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

  // After a good reading, going on is the main button. Otherwise it is reading again.
  const readWell = Boolean(result) && result.words.every((w) => w.outcome === "correct");

  let buttonText = t.start;
  if (recording) buttonText = t.stop;
  else if (sending) buttonText = t.sending;
  else if (result || error) buttonText = t.again;

  return (
    <div className="stack two-part reading">
      <nav className="steps" aria-label={t.sentence}>
        <button onClick={() => move(-1)} disabled={busy || index === 0} aria-label={t.previous}><Icon name="left" /></button>
        <div className="steps-count">
          <span>{index + 1} / {sentences.length}</span>
          <div className="bar" aria-hidden="true"><span style={{ width: `${(100 * (index + 1)) / sentences.length}%` }} /></div>
        </div>
        <button onClick={() => (last ? onFinish() : move(1))} disabled={busy} aria-label={last ? finishLabel : t.next}>
          <Icon name={last ? "flag" : "right"} />
        </button>
      </nav>

      <section className="card story-page" key={index} aria-live="polite">
        {result && !result.uncertain ? (
          <WordResults words={result.words} labels={t.labels} lang={sentence.bookLang} tap={tap} />
        ) : (
          <p className="sentence tappable" lang={sentence.bookLang} translate="no">
            {sentence.text.split(/\s+/).map((word, i) => (
              <TapWord key={i} index={i} lang={sentence.bookLang} {...tap}>{word}</TapWord>
            ))}
          </p>
        )}
        <p className="hint tap-hint"><Icon name="sound" /> {t.tapWord}</p>
      </section>

      <div className="part feedback">
        {result && <ResultNotices result={result} coaching={coaching} bookLang={sentence.bookLang} t={t} />}
        {result?.reviews?.length > 0 && <ReviewSteps reviews={result.reviews} lang={sentence.bookLang} t={t} />}
        {error && <ErrorNotice code={error} t={t} />}
      </div>

      <div className="actions">
        {result && !result.uncertain && (
          <button className={readWell ? "primary" : "secondary"} onClick={() => (last ? onFinish() : move(1))} disabled={busy}>
            {last ? finishLabel : t.next} <Icon name={last ? "flag" : "right"} />
          </button>
        )}
        <button
          className={`record ${readWell ? "secondary" : "primary"} ${recording ? "recording" : ""}`}
          onClick={toggle}
          disabled={!ready || sending || recorder.status === "starting"}
        >
          <Icon name={recording ? "stop" : sending ? "wait" : "mic"} />
          {buttonText}
        </button>
      </div>
    </div>
  );
}
