import { Router } from "express";
import { isBookLang } from "../lib/languages.js";
import { complete, createSpeech, messagePieces, slowThenNormal } from "../lib/speech.js";
import { fail, isId, perFamily } from "./shared.js";

const MAX_TEXT = 400; // characters: one long sentence
const MAX_WORD = 40;

export function speechRouter({ store, takeCall, speak }) {
  const router = Router();
  const speech = createSpeech({ store, takeCall, speak });

  // Checks { childId, text, lang }. Returns an error to send, or null.
  async function problem({ familyId, body }, maxLength) {
    const { childId, text, lang } = body ?? {};
    const child = isId(childId) && (await store.getChild(familyId, childId));
    if (!child) return [404, "child_not_found"];
    if (!isBookLang(lang)) return [400, "bad_language"];
    if (typeof text !== "string" || !/\p{L}/u.test(text)) return [400, "text_missing"];
    if (text.length > maxLength) return [400, "text_too_long"];
    return null;
  }

  // Reads one sentence of a book aloud. audio is null if Sarvam fails or the daily limit is reached.
  router.post("/", perFamily(60), async (req, res) => {
    const error = await problem(req, MAX_TEXT);
    if (error) return fail(res, ...error);
    const { text, lang } = req.body;
    const [audio] = await speech(messagePieces([{ text: text.trim(), lang }]));
    res.json({ audio });
  });

  // Says one word slowly, then normally: { audio: [slow, normal] }, or null.
  router.post("/word", perFamily(60), async (req, res) => {
    const error = await problem(req, MAX_WORD);
    if (error) return fail(res, ...error);
    const { text, lang } = req.body;
    res.json({ audio: complete(await speech(slowThenNormal(text.trim(), lang))) });
  });

  return router;
}
