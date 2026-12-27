import { useEffect, useState } from "react";
import { getPage, sendReading } from "../api.js";
import { useRecorder } from "../useRecorder.js";
import ErrorNotice from "../components/ErrorNotice.jsx";
import Notice from "../components/Notice.jsx";
import WordResults from "../components/WordResults.jsx";

function ResultNotices({ result, t }) {
  if (result.uncertain) {
    return <Notice icon="👂" text={result.reason === "no_speech" ? t.noSpeech : t.unclear} />;
  }
  const wordsWith = (outcome) =>
    result.words.filter((w) => w.outcome === outcome).map((w) => w.word.replace(/[।॥?!.,“”"]/g, "")).join(", ");
  const mismatch = wordsWith("mismatch");
  const missed = wordsWith("missed");
  if (!mismatch && !missed) return <Notice icon="🌟" text={t.wellRead} />;
  return (
    <>
      {mismatch && <Notice icon="💪" text={<>{t.tryAgain} <span lang="hi" translate="no">{mismatch}</span></>} />}
      {missed && <Notice icon="🗣️" text={<>{t.practise} <span lang="hi" translate="no">{missed}</span></>} />}
    </>
  );
}

export default function ReadScreen({ t, ready, pageId, onFinish }) {
  const [sentences, setSentences] = useState(null);
  const [index, setIndex] = useState(0);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!ready) return;
    let current = true;
    getPage(pageId).then(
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
  }, [ready, pageId]);

  const sentence = sentences?.[index];

  const recorder = useRecorder({
    onError: setError,
    onDone: async (audio) => {
      setSending(true);
      try {
        setResult(await sendReading(sentence.id, audio));
      } catch (err) {
        setError(err.message);
      } finally {
        setSending(false);
      }
    },
  });

  if (!sentence) return error ? <ErrorNotice code={error} t={t} /> : <Notice icon="📖" text={t.opening} />;

  const recording = recorder.status === "recording";
  const busy = sending || recorder.status !== "idle";
  const last = index === sentences.length - 1;

  function clear() {
    setResult(null);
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
        <button onClick={() => (last ? onFinish() : move(1))} disabled={busy} aria-label={last ? t.finish : t.next}>
          {last ? "🏁" : "▶"}
        </button>
      </nav>

      <section className="card" aria-live="polite">
        {result && !result.uncertain ? (
          <WordResults words={result.words} labels={t.labels} />
        ) : (
          <p className="sentence" lang="hi" translate="no">{sentence.text}</p>
        )}
      </section>

      {result && <ResultNotices result={result} t={t} />}
      {error && <ErrorNotice code={error} t={t} />}

      <div className="actions">
        {result && !result.uncertain && (
          <button className="secondary" onClick={() => (last ? onFinish() : move(1))} disabled={busy}>
            {last ? `🏁 ${t.finish}` : `▶ ${t.next}`}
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
