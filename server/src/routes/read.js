import { Router } from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import { compareReading } from "../lib/compareReading.js";
import { sentences } from "../lib/sentences.js";

const AUDIO_TYPE = /^(audio\/[\w.+-]+|video\/(webm|mp4))$/;
const HAS_WORDS = /[\p{L}\p{N}]/u;

// Memory storage: a child's audio is never written to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

const fail = (res, status, code) => res.status(status).json({ error: code });

export function readRouter({ transcribe, takeCall }) {
  const router = Router();

  const perIp = rateLimit({
    windowMs: 60_000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => fail(res, 429, "too_many_requests"),
  });

  router.post("/", perIp, upload.single("audio"), async (req, res) => {
    const id = req.body?.sentenceId;
    const sentence = Object.hasOwn(sentences, id ?? "") ? sentences[id] : null;
    if (!sentence) return fail(res, 404, "sentence_not_found");
    if (!req.file?.size || !AUDIO_TYPE.test(req.file.mimetype)) {
      return fail(res, 400, "audio_missing");
    }
    if (!takeCall()) return fail(res, 429, "daily_limit");

    const { transcript, words } = await transcribe({
      audio: req.file.buffer,
      mimeType: req.file.mimetype,
      language: sentence.language,
    });

    // Silence is a recording problem, not six missed words.
    if (!HAS_WORDS.test(transcript)) return fail(res, 422, "no_speech");
    res.json(compareReading(sentence.text, transcript, words));
  });

  return router;
}
