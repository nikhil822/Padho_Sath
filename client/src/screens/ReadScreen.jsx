import { useCallback, useEffect, useState } from "react";
import { sendReading, waitForServer } from "../api.js";
import { useRecorder } from "../useRecorder.js";
import { sentence } from "../sentence.js";
import { STRINGS } from "../strings.js";
import LanguageSwitch from "../components/LanguageSwitch.jsx";
import Notice from "../components/Notice.jsx";
import WordResults from "../components/WordResults.jsx";

const CONSENT_KEY = "padhosath-audio-consent";

const LANGUAGE_KEY = "padhosath-language";

const ERROR_ICONS = {
  mic_denied: "🎤",
  mic_missing: "🎤",
  mic_failed: "🎤",
  no_speech: "👂",
  network: "📶",
  too_many_requests: "⏳",
  daily_limit: "🌙",
};

export default function ReadScreen() {
  const [lang, setLang] = useState(() => (localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "hi"));
  const t = STRINGS[lang];
  const [server, setServer] = useState("checking"); // checking | waking | ready | down
  const [agreed, setAgreed] = useState(() => localStorage.getItem(CONSENT_KEY) === "yes");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // Tells screen readers and the browser's translator which language the page is in.
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem(LANGUAGE_KEY, lang);
  }, [lang]);

  const connect = useCallback(async () => {
    setServer("checking");
    // Only mention waking up if the server is slow to answer.
    const slow = setTimeout(() => setServer("waking"), 1500);
    const ok = await waitForServer();
    clearTimeout(slow);
    setServer(ok ? "ready" : "down");
  }, []);

  useEffect(() => {
    connect();
  }, [connect]);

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

  const recording = recorder.status === "recording";

  function toggle() {
    if (recording) return recorder.stop();
    setResult(null);
    setError(null);
    recorder.start();
  }

  function agree() {
    localStorage.setItem(CONSENT_KEY, "yes");
    setAgreed(true);
  }

  let buttonText = t.start;
  if (recording) buttonText = t.stop;
  else if (sending) buttonText = t.sending;
  else if (result || error) buttonText = t.again;

  return (
    <main>
      <header>
        <h1 translate="no">📖 PadhoSath</h1>
        <LanguageSwitch lang={lang} onChange={setLang} label={t.chooseLanguage} />
      </header>

      <section className="card" aria-live="polite">
        {result ? (
          <WordResults words={result.words} labels={t.labels} />
        ) : (
          <p className="sentence" lang="hi" translate="no">{sentence.text}</p>
        )}
      </section>

      {result && (
        result.practice.length === 0
          ? <Notice icon="🌟" text={t.wellRead} />
          : <Notice icon="💪" text={<>{t.practise} <span lang="hi" translate="no">{result.practice.join(", ")}</span></>} />
      )}
      {error && <Notice icon={ERROR_ICONS[error] ?? "🔄"} text={t.errors[error] ?? t.errors.other} />}
      {server === "waking" && (
        <Notice icon="🌅" text={t.waking} />
      )}
      {server === "down" && (
        <Notice icon="📶" text={t.down}>
          <button className="secondary" onClick={connect}>🔄 {t.reconnect}</button>
        </Notice>
      )}

      {agreed ? (
        <button
          className={`record ${recording ? "recording" : ""}`}
          onClick={toggle}
          disabled={server !== "ready" || sending || recorder.status === "starting"}
        >
          <span aria-hidden="true">{recording ? "⏹" : sending ? "⏳" : "🎤"}</span>
          {buttonText}
        </button>
      ) : (
        <Notice
          icon="🔒"
          text={t.consent}
        >
          <button className="secondary" onClick={agree}>✅ {t.agree}</button>
        </Notice>
      )}
    </main>
  );
}
