import { useCallback, useEffect, useState } from "react";
import { sendReading, waitForServer } from "../api.js";
import { useRecorder } from "../useRecorder.js";
import { sentence } from "../sentence.js";
import Notice from "../components/Notice.jsx";
import WordResults from "../components/WordResults.jsx";

const CONSENT_KEY = "padho-saath-audio-consent";

const ERRORS = {
  mic_denied: { icon: "🎤", hi: "माइक की अनुमति नहीं मिली। ब्राउज़र की सेटिंग में माइक चालू करें।", en: "Microphone permission is off. Turn it on in your browser settings." },
  mic_missing: { icon: "🎤", hi: "इस ब्राउज़र में माइक नहीं मिला।", en: "No microphone found, or this page isn't on HTTPS." },
  mic_failed: { icon: "🎤", hi: "माइक चालू नहीं हुआ। चलो, फिर से कोशिश करें।", en: "The microphone didn't start. Let's try that again." },
  no_speech: { icon: "👂", hi: "आवाज़ सुनाई नहीं दी। थोड़ा पास आकर फिर से पढ़ें।", en: "We didn't hear anything. Come a little closer and read again." },
  network: { icon: "📶", hi: "इंटरनेट नहीं चल रहा। जाँचकर फिर से कोशिश करें।", en: "Connection problem. Check the internet and try again." },
  too_many_requests: { icon: "⏳", hi: "एक मिनट रुककर फिर से पढ़ें।", en: "Please wait a minute, then read again." },
  daily_limit: { icon: "🌙", hi: "आज के लिए इतना ही। कल फिर पढ़ेंगे!", en: "The app has reached today's limit. Come back tomorrow." },
};
const OTHER_ERROR = { icon: "🔄", hi: "कुछ रुकावट आई। चलो, फिर से कोशिश करें।", en: "Something got stuck. Let's try that again." };

export default function ReadScreen() {
  const [server, setServer] = useState("checking"); // checking | waking | ready | down
  const [agreed, setAgreed] = useState(() => localStorage.getItem(CONSENT_KEY) === "yes");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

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

  let buttonText = "पढ़ना शुरू करें";
  if (recording) buttonText = "पढ़ लिया";
  else if (sending) buttonText = "सुन रहे हैं…";
  else if (result || error) buttonText = "फिर से पढ़ें";

  return (
    <main>
      <h1>📖 पढ़ो साथ</h1>

      <section className="card" aria-live="polite">
        {result ? (
          <WordResults words={result.words} />
        ) : (
          <p className="sentence">{sentence.text}</p>
        )}
      </section>

      {result && (
        result.practice.length === 0
          ? <Notice icon="🌟" hi="बहुत बढ़िया पढ़ा!" en="Lovely reading!" />
          : <Notice icon="💪" hi={`चलो, फिर से पढ़ें: ${result.practice.join(", ")}`} en="Let's try these words again." />
      )}
      {error && <Notice {...(ERRORS[error] ?? OTHER_ERROR)} />}
      {server === "waking" && (
        <Notice icon="🌅" hi="ऐप जाग रहा है… एक मिनट लग सकता है।" en="The app is waking up. This can take a minute." />
      )}
      {server === "down" && (
        <Notice icon="📶" hi="ऐप से जुड़ नहीं पाए।" en="We couldn't reach the app.">
          <button className="secondary" onClick={connect}>🔄 फिर से जोड़ें</button>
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
          hi="माता-पिता के लिए: बच्चे की आवाज़ शब्द पहचानने के लिए Sarvam को भेजी जाएगी। यह ऐप आवाज़ सेव नहीं करता।"
          en="For parents: your child's voice will be sent to Sarvam to recognise the words. This app does not save the recording."
        >
          <button className="secondary" onClick={agree}>✅ मैं सहमत हूँ · I agree</button>
        </Notice>
      )}
    </main>
  );
}
