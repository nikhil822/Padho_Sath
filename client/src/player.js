// Plays sounds one after another. Only one thing plays at a time in the whole app.
let stopCurrent = null;

// Very short silence. Phones only allow sound from a player started by a tap,
// so this starts it at once when the real sound still has to be loaded.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAIA+AAABAAgAZGF0YQAAAAA=";

// Phones play a Blob more reliably than a long data URL.
function toUrl(sound) {
  // Not just "/": base64 MP3 data often starts with "//".
  if (sound.startsWith("/voice/")) return sound;
  const bytes = Uint8Array.from(atob(sound), (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
}

/**
 * Call this from a tap. Returns a function that stops it.
 * @param {(string | (() => Promise<string|null>))[]} sounds a file path, a base64 MP3,
 *   or a function that loads one
 * @param {{ onStart?: (index: number) => void, onDone?: (result: "idle"|"failed") => void }} events
 */
export function playSounds(sounds, { onStart, onDone } = {}) {
  stopCurrent?.();
  const player = new Audio();
  let finished = false;
  let url = null;

  const release = () => url?.startsWith("blob:") && URL.revokeObjectURL(url);
  function finish(result) {
    if (finished) return;
    finished = true;
    player.pause();
    release();
    if (stopCurrent === stop) stopCurrent = null;
    onDone?.(result);
  }
  const stop = () => finish("idle");
  stopCurrent = stop;

  function start(sound, index) {
    if (finished) return;
    if (!sound) return finish("failed");
    release();
    url = toUrl(sound);
    player.onplaying = () => onStart?.(index);
    player.onerror = () => finish("failed");
    player.onended = () => playFrom(index + 1);
    player.src = url;
    player.play().catch(() => finish("failed"));
  }

  function playFrom(index) {
    if (index === sounds.length) return finish("idle");
    const sound = sounds[index];
    if (typeof sound === "string") return start(sound, index);
    if (index === 0) {
      player.src = SILENCE;
      player.play().catch(() => {});
    }
    sound().then((loaded) => start(loaded, index), () => finish("failed"));
  }

  playFrom(0);
  return stop;
}
