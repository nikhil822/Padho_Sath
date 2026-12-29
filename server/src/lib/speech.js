import { createHash } from "node:crypto";
import { VOICES } from "../sarvam/tts.js";

export const MESSAGE_PACE = 0.9;
export const WORD_PACE = 0.8;
const SLOW_PACE = 0.6; // slower than this, Bulbul adds sounds of its own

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

// Returns a function that turns [{ text, pace, lang }] into base64 MP3s (or null), in the same order.
// Each piece is paid for once, then served from the database.
export function createSpeech({ store, takeCall, speak }) {
  return async function speech(pieces) {
    const hashes = pieces.map(({ text, pace, lang }) =>
      createHash("sha256").update(JSON.stringify([text, VOICES[lang], pace])).digest("hex")
    );
    const saved = await store.getSpeech(hashes);
    return Promise.all(
      pieces.map(async ({ text, pace, lang }, i) => {
        let audio = saved.get(hashes[i]);
        if (!audio) {
          audio = await tryCall(takeCall, () => speak(text, pace, lang));
          // Saved in the background, so the parent doesn't wait for it.
          if (audio) store.saveSpeech(hashes[i], audio).catch((err) => console.error(err.message));
        }
        return audio?.toString("base64") ?? null;
      })
    );
  };
}

export const messagePieces = (parts) => parts.map((part) => ({ ...part, pace: MESSAGE_PACE }));
export const wordPieces = (words, lang) => words.map((text) => ({ text, lang, pace: WORD_PACE }));

// One word slowly, then normally.
export const slowThenNormal = (word, lang) => [SLOW_PACE, MESSAGE_PACE].map((pace) => ({ text: word, lang, pace }));

// A message with a part missing wouldn't make sense, so it's all or nothing.
export const complete = (audio) => (audio.every(Boolean) ? audio : null);
