import { Router } from "express";
import { checkRetelling, retellMessage } from "../lib/retelling.js";
import { complete, createSpeech, messagePieces, tryCall } from "../lib/speech.js";
import { AUDIO_TYPE, fail, isId, perFamily, perIp, uploadOne } from "./shared.js";

export function retellRouter({ store, takeCall, transcribe, compareRetelling, speak }) {
  const router = Router();
  const speech = createSpeech({ store, takeCall, speak });

  // The child says what the page was about, in any language. Nothing they say is saved or returned.
  // Returns { heard, remembered: [sentences from the page], bookLang, text, audio }.
  router.post("/", perIp(50), perFamily(5), uploadOne("audio", 5), async (req, res) => {
    const id = req.body?.pageId;
    const sentences = isId(id) ? await store.getSentences(req.familyId, id) : [];
    if (!sentences.length) return fail(res, 404, "page_not_found");
    if (!req.file?.size || !AUDIO_TYPE.test(req.file.mimetype)) return fail(res, 400, "audio_missing");
    if (!(await takeCall())) return fail(res, 429, "daily_limit");

    const { name, bookLang, parentLang } = sentences[0];
    // No language: a child can read an English page and explain it in Hindi.
    const { transcript } = await transcribe({ audio: req.file.buffer, mimeType: req.file.mimetype });
    if (!/\p{L}/u.test(transcript)) return res.json({ heard: false, remembered: [], bookLang, text: null, audio: null });

    const page = sentences.map((s) => s.text);
    const reply = await tryCall(takeCall, () => compareRetelling({ page, retelling: transcript, parentLang }));
    const { remembered, question } = checkRetelling(reply, { sentences: page, retelling: transcript, parentLang });
    const parts = retellMessage({ name, remembered, question, parentLang });
    res.json({
      heard: true,
      remembered,
      bookLang,
      text: parts.map((part) => part.text).join(" "),
      audio: complete(await speech(messagePieces(parts))),
    });
  });

  return router;
}
