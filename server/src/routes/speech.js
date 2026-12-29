import { Router } from "express";
import { isLang } from "../lib/languages.js";
import { createSpeech, messagePieces } from "../lib/speech.js";
import { fail, isId, perFamily } from "./shared.js";

const MAX_TEXT = 400; // characters: one long sentence

export function speechRouter({ store, takeCall, speak }) {
  const router = Router();
  const speech = createSpeech({ store, takeCall, speak });

  // Reads one sentence of a book aloud. audio is null if Sarvam fails or the daily limit is reached.
  router.post("/", perFamily(60), async (req, res) => {
    const { childId, text, lang } = req.body ?? {};
    const child = isId(childId) && (await store.getChild(req.familyId, childId));
    if (!child) return fail(res, 404, "child_not_found");
    if (!isLang(lang)) return fail(res, 400, "bad_language");
    if (typeof text !== "string" || !/\p{L}/u.test(text)) return fail(res, 400, "text_missing");
    if (text.length > MAX_TEXT) return fail(res, 400, "text_too_long");
    const [audio] = await speech(messagePieces([{ text: text.trim(), lang }]));
    res.json({ audio });
  });

  return router;
}
