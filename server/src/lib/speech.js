import { createHash } from "node:crypto";
import { VOICE } from "../sarvam/tts.js";

export const MESSAGE_PACE = 0.9;
export const WORD_PACE = 0.8;

// Coaching should never break a reading. If Sarvam fails or the daily limit
// is reached, this returns null and the app carries on without that part.
export async function tryCall(takeCall, work) {
  try {
    return (await takeCall()) ? await work() : null;
  } catch (err) {
    console.error(err.message);
    return null;
  }
}

// Returns a function that turns [{ text, pace }] into base64 MP3s (or null), in the same order.
// Each piece is paid for once, then served from the database.
export function createSpeech({ store, takeCall, speak }) {
  return async function speech(pieces) {
    const hashes = pieces.map(({ text, pace }) =>
      createHash("sha256").update(JSON.stringify([text, VOICE, pace])).digest("hex")
    );
    const saved = await store.getSpeech(hashes);
    return Promise.all(
      pieces.map(async ({ text, pace }, i) => {
        let audio = saved.get(hashes[i]);
        if (!audio) {
          audio = await tryCall(takeCall, () => speak(text, pace));
          // Saved in the background, so the parent doesn't wait for it.
          if (audio) store.saveSpeech(hashes[i], audio).catch((err) => console.error(err.message));
        }
        return audio?.toString("base64") ?? null;
      })
    );
  };
}

export const messagePieces = (parts) => parts.map((text) => ({ text, pace: MESSAGE_PACE }));
export const wordPieces = (words) => words.map((text) => ({ text, pace: WORD_PACE }));

// A message with a part missing wouldn't make sense, so it's all or nothing.
export const complete = (audio) => (audio.every(Boolean) ? audio : null);
