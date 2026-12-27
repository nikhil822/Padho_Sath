import { Router } from "express";
import { compareReading } from "../lib/compareReading.js";
import { toOutcomes } from "../lib/outcomes.js";
import { fail, isId, perFamily, perIp, uploadOne } from "./shared.js";

const AUDIO_TYPE = /^(audio\/[\w.+-]+|video\/(webm|mp4))$/;

export function readRouter({ store, transcribe, takeCall }) {
  const router = Router();

  router.post("/", perIp(100), perFamily(10), uploadOne("audio", 5), async (req, res) => {
    // Every sentence belongs to a child, and a child can't be added without consent.
    const id = req.body?.sentenceId;
    const sentence = isId(id) && (await store.getSentence(req.familyId, id));
    if (!sentence) return fail(res, 404, "sentence_not_found");
    if (!req.file?.size || !AUDIO_TYPE.test(req.file.mimetype)) {
      return fail(res, 400, "audio_missing");
    }
    if (!(await takeCall())) return fail(res, 429, "daily_limit");

    const { transcript, words } = await transcribe({
      audio: req.file.buffer,
      mimeType: req.file.mimetype,
      language: sentence.reading_lang,
    });

    const result = toOutcomes(compareReading(sentence.text, transcript, words));
    const attemptId = await store.addAttempt(sentence.id, result);
    res.json({ attemptId, ...result });
  });

  return router;
}
