import { Router } from "express";
import { compareReading } from "../lib/compareReading.js";
import { splitWords } from "../lib/coaching.js";
import { toOutcomes } from "../lib/outcomes.js";
import { planReviews } from "../lib/schedule.js";
import { fail, isId, perFamily, perIp, toSkip, uploadOne } from "./shared.js";

const AUDIO_TYPE = /^(audio\/[\w.+-]+|video\/(webm|mp4))$/;

export function readRouter({ store, transcribe, takeCall }) {
  const router = Router();

  // A problem with reviews should never lose a reading.
  const orNull = (work) => work.catch((err) => (console.error(err.message), null));

  router.post("/", perIp(100), perFamily(10), uploadOne("audio", 5), async (req, res) => {
    // Every sentence belongs to a child, and a child can't be added without consent.
    const id = req.body?.sentenceId;
    const sentence = isId(id) && (await store.getSentence(req.familyId, id));
    if (!sentence) return fail(res, 404, "sentence_not_found");
    if (!req.file?.size || !AUDIO_TYPE.test(req.file.mimetype)) {
      return fail(res, 400, "audio_missing");
    }
    if (!(await takeCall())) return fail(res, 429, "daily_limit");

    const skip = toSkip(req.body.skip);
    // Looked up while Saaras listens, so the child doesn't wait longer.
    const [{ transcript, words }, history] = await Promise.all([
      transcribe({ audio: req.file.buffer, mimeType: req.file.mimetype, language: sentence.reading_lang }),
      orNull(store.getReadingHistory({ childId: sentence.childId, sentenceId: id, words: splitWords(sentence.text), skip })),
    ]);

    const result = toOutcomes(compareReading(sentence.text, transcript, words));
    // An uncertain reading changes no reviews.
    const plan =
      history && !result.uncertain
        ? planReviews({ text: sentence.text, outcomes: result.words, ...history })
        : { results: [], hard: [] };
    const [attemptId, saved] = await Promise.all([
      store.addAttempt(sentence.id, result),
      orNull(store.saveReviews({ childId: sentence.childId, sentenceId: id, skip, ...plan })),
    ]);
    // For each due word: how many days until it comes back, or done.
    const reviews = saved ? plan.results.map(({ word, next }) => ({ word, days: next.days, done: next.done })) : [];
    res.json({ attemptId, ...result, reviews });
  });

  return router;
}
