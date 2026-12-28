import { Router } from "express";
import {
  buildMessage, checkMeaning, chooseCoaching, needsMeaning, reusableParts, wordsToExplain,
} from "../lib/coaching.js";
import { complete, createSpeech, messagePieces, tryCall, wordPieces } from "../lib/speech.js";
import { fail, isId, perFamily } from "./shared.js";

export function coachRouter({ store, takeCall, speak, explainWords }) {
  const router = Router();
  const speech = createSpeech({ store, takeCall, speak });

  // Asks for the meanings we don't have yet. Returns { word: meaning }, "" when there's no good one.
  // The LLM gets the words and their sentence only, never the child's name.
  async function findMeanings(words, { sentenceId, text, meanings: saved, bookLang, parentLang }) {
    // A saved meaning can be in another language, if the parent has changed theirs.
    const meanings = Object.fromEntries(
      Object.entries(saved).filter(([word, meaning]) => !meaning || checkMeaning(word, meaning, parentLang))
    );
    const missing = words.filter((w) => needsMeaning(w) && !(w in meanings));
    if (!missing.length) return meanings;
    const reply = await tryCall(takeCall, () => explainWords(missing, text, { bookLang, parentLang }));
    if (!reply) return meanings;
    const found = Object.fromEntries(
      missing.map((word) => [word, checkMeaning(word, reply.find((m) => m?.word === word)?.meaning, parentLang) ?? ""])
    );
    await store.saveMeanings(sentenceId, found);
    return { ...meanings, ...found };
  }

  // Sent when a sentence is shown, so coaching is quick once the child has read it.
  router.post("/prepare", perFamily(30), async (req, res) => {
    const { sentenceId } = req.body ?? {};
    const sentence = isId(sentenceId) && (await store.getSentence(req.familyId, sentenceId));
    if (!sentence) return fail(res, 404, "sentence_not_found");
    await Promise.all([
      findMeanings(wordsToExplain(sentence.text), { ...sentence, sentenceId }),
      speech(messagePieces(reusableParts(sentence.name, sentence.parentLang))),
    ]);
    res.json({ ok: true });
  });

  // Returns { kind, text, audio: [base64 MP3], words: [{ word, audio }] }.
  // Play `audio` in order. text and audio can be null.
  router.post("/", perFamily(20), async (req, res) => {
    const { attemptId } = req.body ?? {};
    const attempt = isId(attemptId) && (await store.getAttempt(req.familyId, attemptId));
    if (!attempt) return fail(res, 404, "attempt_not_found");

    const { kind, words } = chooseCoaching(attempt);
    if (kind === "none" || kind === "retry") return res.json({ kind, text: null, audio: null, words: [] });

    const { name, bookLang, parentLang } = attempt;
    const meanings = await findMeanings(words, attempt);
    const parts = buildMessage({
      name,
      kind,
      bookLang,
      parentLang,
      words: words.map((word) => ({ word, meaning: meanings[word] })),
    });
    const [audio] = await Promise.all([
      speech([...messagePieces(parts), ...wordPieces(words, bookLang)]),
      kind === "coach" && store.markCoached(attemptId),
    ]);
    res.json({
      kind,
      text: parts.map((part) => part.text).join(" "),
      audio: complete(audio.slice(0, parts.length)),
      words: words.map((word, i) => ({ word, audio: audio[parts.length + i] })),
    });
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
