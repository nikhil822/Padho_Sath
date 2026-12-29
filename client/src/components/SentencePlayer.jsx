import { useEffect, useRef, useState } from "react";
import { getSpeech } from "../api.js";
import { bringIntoView } from "../motion.js";
import { playSounds } from "../player.js";
import Icon from "./Icon.jsx";

// Reads sentences aloud: all of them in order, or one when it is tapped.
// intro: a recorded message, spoken before the first time.
export default function SentencePlayer({ sentences, lang, childId, intro, t }) {
  const [playing, setPlaying] = useState(null); // null | "all" | "one"
  const [active, setActive] = useState(null); // index of the sentence being spoken
  const [failed, setFailed] = useState(null); // index of a sentence whose sound didn't come
  const loaded = useRef(new Map()); // sentence -> promise of its sound
  const introduced = useRef(false);
  const stop = useRef(null);
  const items = useRef([]);

  // Each sentence is asked for once. A failure is forgotten, so tapping again retries.
  function load(index) {
    const text = sentences[index];
    if (text === undefined) return null;
    if (!loaded.current.has(text)) {
      const sound = getSpeech(childId, text, lang).catch(() => null);
      loaded.current.set(text, sound);
      sound.then((audio) => !audio && loaded.current.delete(text));
    }
    return loaded.current.get(text);
  }

  // The first sentence is ready before the first tap.
  useEffect(() => {
    load(0);
    return () => stop.current?.();
  }, [sentences]);

  function play(mode, indexes) {
    const withIntro = mode === "all" && !introduced.current;
    const offset = withIntro ? 1 : 0;
    let last = indexes[0];
    setPlaying(mode);
    setFailed(null);
    setActive(mode === "one" ? last : null);
    stop.current = playSounds(
      [
        ...(withIntro ? [intro] : []),
        ...indexes.map((index) => () => {
          last = index;
          return load(index);
        }),
      ],
      {
        onStart: (step) => {
          introduced.current ||= withIntro;
          const index = indexes[step - offset];
          if (index === undefined) return;
          setActive(index);
          if (mode === "all") {
            load(index + 1); // so there's no gap
            bringIntoView(items.current[index]);
          }
        },
        onDone: (result) => {
          setPlaying(null);
          setActive(null);
          if (result === "failed") setFailed(last);
        },
      }
    );
  }

  return (
    <>
      <section className="listen-all">
        <button
          type="button"
          className="play"
          onClick={() => (playing === "all" ? stop.current() : play("all", sentences.map((_, i) => i)))}
          aria-label={t.listenAll}
        >
          <Icon name={playing === "all" ? "pause" : "play"} />
        </button>
        <p>{t.checkTextHint}</p>
      </section>
      <ol className="sentence-list" lang={lang} translate="no">
        {sentences.map((sentence, i) => (
          <li key={i} ref={(item) => { items.current[i] = item; }}>
            <button
              type="button"
              className={active === i ? "active" : ""}
              aria-current={active === i}
              onClick={() => (playing === "one" && active === i ? stop.current() : play("one", [i]))}
            >
              <Icon name={failed === i ? "mute" : active === i ? "pause" : "sound"} />
              {sentence}
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
