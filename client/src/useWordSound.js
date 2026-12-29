import { useCallback, useEffect, useRef, useState } from "react";
import { getWordSpeech } from "./api.js";
import { playSounds } from "./player.js";

// Says a word slowly, then normally, when it is tapped. It never needs the microphone.
// word: { index, status } of the last tapped word. status: loading | playing | failed
export function useWordSound(childId) {
  const [word, setWord] = useState(null);
  const loaded = useRef(new Map()); // word -> promise of [slow, normal]
  const stopSound = useRef(null);

  const stop = useCallback(() => {
    stopSound.current?.();
    setWord(null);
  }, []);
  useEffect(() => () => stopSound.current?.(), []);

  function load(text, lang) {
    const key = `${lang}:${text}`;
    if (!loaded.current.has(key)) {
      const sounds = getWordSpeech(childId, text, lang).catch(() => null);
      loaded.current.set(key, sounds);
      sounds.then((audio) => !audio && loaded.current.delete(key)); // tapping again retries
    }
    return loaded.current.get(key);
  }

  function say(index, text, lang) {
    const sounds = () => load(text, lang);
    setWord({ index, status: "loading" });
    stopSound.current = playSounds(
      [() => sounds().then((audio) => audio?.[0]), () => sounds().then((audio) => audio?.[1])],
      {
        onStart: () => setWord({ index, status: "playing" }),
        onDone: (result) => setWord(result === "failed" ? { index, status: "failed" } : null),
      }
    );
  }

  return { word, say, stop };
}
