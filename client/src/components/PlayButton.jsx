import { useEffect, useRef, useState } from "react";

let current = null; // only one sound at a time

// Phones play a Blob more reliably than a long data URL.
function toUrl(sound) {
  // Not just "/": base64 MP3 data often starts with "//".
  if (sound.startsWith("/voice/")) return sound;
  const bytes = Uint8Array.from(atob(sound), (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
}

// sounds: played in order. Each is a file path or a base64 MP3.
// onPlayed runs when the sound really starts.
export default function PlayButton({ sounds, label, small = false, onPlayed, children }) {
  const [status, setStatus] = useState("idle"); // idle | playing | failed
  const audio = useRef(null);
  const key = sounds.join();

  // Stop when the message goes away or changes.
  useEffect(
    () => () => {
      audio.current?.stop();
      audio.current = null;
    },
    [key]
  );

  function play() {
    current?.stop();
    const urls = sounds.map(toUrl);
    // One player for all parts: phones only allow sound from the player that was tapped.
    const player = new Audio();
    let next = 0;
    let finished = false;

    const finish = (result) => {
      if (finished) return;
      finished = true;
      player.pause();
      urls.filter((url) => url.startsWith("blob:")).forEach((url) => URL.revokeObjectURL(url));
      if (current === player) current = null;
      setStatus(result);
    };
    const playNext = () => {
      if (next === urls.length) return finish("idle");
      player.src = urls[next];
      next += 1;
      player.play().catch(() => finish("failed"));
    };

    player.stop = () => finish("idle");
    player.onended = playNext;
    player.onerror = () => finish("failed");
    player.onplaying = () => {
      if (next === 1) onPlayed?.();
    };
    audio.current = current = player;
    setStatus("playing");
    playNext();
  }

  const icon = { idle: small ? "🔊" : "▶", playing: "⏸", failed: "🔇" }[status];
  return (
    <button
      type="button"
      className={small ? "play-word" : "play"}
      onClick={() => (status === "playing" ? audio.current.stop() : play())}
      aria-label={label}
    >
      <span aria-hidden="true">{icon}</span>
      {children}
    </button>
  );
}
