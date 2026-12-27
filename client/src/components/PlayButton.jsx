import { useEffect, useRef, useState } from "react";

let current = null; // only one sound at a time

// src: a file path or data URL. onPlayed runs when the sound really starts.
export default function PlayButton({ src, label, small = false, onPlayed, children }) {
  const [playing, setPlaying] = useState(false);
  const audio = useRef(null);

  // Stop when the message goes away or changes.
  useEffect(() => () => audio.current?.pause(), [src]);

  function toggle() {
    if (playing) return audio.current.pause();
    current?.pause();
    const sound = new Audio(src);
    sound.onplaying = () => {
      setPlaying(true);
      onPlayed?.();
    };
    sound.onpause = sound.onended = sound.onerror = () => setPlaying(false);
    audio.current = current = sound;
    sound.play().catch(() => setPlaying(false));
  }

  return (
    <button type="button" className={small ? "play-word" : "play"} onClick={toggle} aria-label={label}>
      <span aria-hidden="true">{playing ? "⏸" : small ? "🔊" : "▶"}</span>
      {children}
    </button>
  );
}
