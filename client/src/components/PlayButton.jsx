import { useEffect, useRef, useState } from "react";
import { playSounds } from "../player.js";
import Icon from "./Icon.jsx";

// sounds: played in order. Each is a file path or a base64 MP3.
// onPlayed runs when the sound really starts.
export default function PlayButton({ sounds, label, small = false, onPlayed, children }) {
  const [status, setStatus] = useState("idle"); // idle | playing | failed
  const stop = useRef(null);
  const key = sounds.join();

  // Stop when the message goes away or changes.
  useEffect(() => () => stop.current?.(), [key]);

  function play() {
    setStatus("playing");
    stop.current = playSounds(sounds, {
      onStart: (index) => index === 0 && onPlayed?.(),
      onDone: setStatus,
    });
  }

  const icon = { idle: small ? "sound" : "play", playing: "pause", failed: "mute" }[status];
  return (
    <button
      type="button"
      className={`${small ? "play-word" : "play"} ${status}`}
      onClick={() => (status === "playing" ? stop.current() : play())}
      aria-label={label}
    >
      <Icon name={icon} />
      {children}
    </button>
  );
}
