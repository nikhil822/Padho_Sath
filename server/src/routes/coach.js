import { createHash } from "node:crypto";
import { Router } from "express";
import { buildMessage, checkMeaning, chooseCoaching, needsMeaning } from "../lib/coaching.js";
import { VOICE } from "../sarvam/tts.js";
import { fail, isId, perFamily } from "./shared.js";

const MESSAGE_PACE = 0.9;
const WORD_PACE = 0.8;

export function coachRouter({ store, takeCall, speak, explainWord }) {
  const router = Router();

  // Coaching should never break a reading. If Sarvam fails or the daily limit
  // is reached, carry on without that part.
  async function attemptCall(work) {
    try {
      return (await takeCall()) ? await work() : null;
    } catch (err) {
      console.error(err.message);
      return null;
    }
  }

  // Returns base64 MP3, or null. Paid for once, then served from the database.
  async function speech(text, pace) {
    const hash = createHash("sha256").update(JSON.stringify([text, VOICE, pace])).digest("hex");
    let audio = await store.getSpeech(hash);
    if (!audio) {
      audio = await attemptCall(() => speak(text, pace));
      if (audio) await store.saveSpeech(hash, audio);
    }
    return audio?.toString("base64") ?? null;
  }

  async function meaningOf(word, { sentenceId, text }) {
    if (!needsMeaning(word)) return null;
    const saved = await store.getMeaning(sentenceId, word);
    if (saved) return saved;
    // The LLM gets the word and its sentence only, never the child's name.
    const meaning = checkMeaning(word, await attemptCall(() => explainWord(word, text)));
    if (meaning) await store.saveMeaning(sentenceId, word, meaning);
    return meaning;
  }

  // Returns { kind, text, audio, words: [{ word, audio }] }. text and audio can be null.
  router.post("/", perFamily(20), async (req, res) => {
    const { attemptId } = req.body ?? {};
    const attempt = isId(attemptId) && (await store.getAttempt(req.familyId, attemptId));
    if (!attempt) return fail(res, 404, "attempt_not_found");

    const { kind, words } = chooseCoaching(attempt);
    if (kind === "none" || kind === "retry") return res.json({ kind, text: null, audio: null, words: [] });

    const explained = await Promise.all(
      words.map(async (word) => ({ word, meaning: await meaningOf(word, attempt) }))
    );
    const text = buildMessage({ name: attempt.name, kind, words: explained });
    const [audio, ...wordAudio] = await Promise.all([
      speech(text, MESSAGE_PACE),
      ...words.map((word) => speech(word, WORD_PACE)),
    ]);
    if (kind === "coach") await store.markCoached(attemptId);
    res.json({ kind, text, audio, words: words.map((word, i) => ({ word, audio: wordAudio[i] })) });
  });

  return router;
}

export function attemptsRouter({ store }) {
  const router = Router();

  router.post("/:id/played", async (req, res) => {
    const found = isId(req.params.id) && (await store.markPlayed(req.familyId, req.params.id));
    if (!found) return fail(res, 404, "attempt_not_found");
    res.json({ ok: true });
  });

  return router;
}
