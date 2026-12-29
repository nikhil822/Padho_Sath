import { createHash } from "node:crypto";
import { Router } from "express";
import { isLang } from "../lib/languages.js";
import { samplePages } from "../lib/samplePage.js";
import { splitSentences } from "../lib/pageText.js";
import { pageReport, reportMessage } from "../lib/report.js";
import { complete, createSpeech, messagePieces, wordPieces } from "../lib/speech.js";
import { fail, isId, perFamily, perIp, uploadMany } from "./shared.js";

const PHOTO_TYPES = ["image/jpeg", "image/png"];
const JOB_ID = /^[\w-]{1,64}$/;
const PHOTO_HASH = /^[0-9a-f]{64}$/;
const MAX_PHOTOS = 5; // in one lesson
const MAX_TEXT = 12_000; // characters
const MAX_SENTENCES = 150;
const MAX_REPORT_WORDS = 8; // in each list

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

// One fingerprint for a lesson. The same photos in the same order and language give the same one.
function fingerprint(files, bookLang) {
  const parts = files.map((file) => sha256(file.buffer));
  if (bookLang !== "hi-IN") parts.push(bookLang); // so pages saved before we had English still match
  return parts.length === 1 ? parts[0] : sha256(parts.join());
}

export function pagesRouter({ store, takeCall, startPageJob, getPageJob, speak }) {
  const router = Router();
  const speech = createSpeech({ store, takeCall, speak });

  // One to five photos, in reading order. They become one page.
  router.post("/photo", perIp(50), perFamily(5), uploadMany("photo", 10, MAX_PHOTOS), async (req, res) => {
    const { childId, bookLang } = req.body ?? {};
    const child = isId(childId) && (await store.getChild(req.familyId, childId));
    if (!child) return fail(res, 404, "child_not_found");
    if (!isLang(bookLang)) return fail(res, 400, "bad_language");
    const files = req.files ?? [];
    if (!files.length || !files.every((f) => f.size && PHOTO_TYPES.includes(f.mimetype))) return fail(res, 400, "photo_missing");

    // The same photos again: open their page instead of paying to read them twice.
    const photoHash = fingerprint(files, bookLang);
    const pageId = await store.findPage(req.familyId, childId, photoHash);
    if (pageId) return res.json({ pageId });

    // Each photo is one paid call.
    for (const _ of files) {
      if (!(await takeCall())) return fail(res, 429, "daily_limit");
    }

    const jobIds = await Promise.all(
      files.map((file) =>
        startPageJob({ photo: file.buffer, mimeType: file.mimetype, language: bookLang })
      )
    );
    res.status(202).json({ jobIds, photoHash });
  });

  router.get("/photo/:jobId", async (req, res) => {
    if (!JOB_ID.test(req.params.jobId)) return fail(res, 404, "job_not_found");
    res.json(await getPageJob(req.params.jobId));
  });

  // The sentences that text would be saved as, so they can be heard first. Saves nothing.
  router.post("/split", (req, res) => {
    const { text } = req.body ?? {};
    if (typeof text !== "string") return fail(res, 400, "text_missing");
    if (text.length > MAX_TEXT) return fail(res, 400, "text_too_long");
    const sentences = splitSentences(text);
    if (!sentences.length) return fail(res, 400, "text_missing");
    if (sentences.length > MAX_SENTENCES) return fail(res, 400, "text_too_long");
    res.json({ sentences });
  });

  // Body: { childId, bookLang, text, photoHash } with the checked text, or { childId, bookLang, sample: true }
  router.post("/", async (req, res) => {
    const { childId, bookLang, text, photoHash, sample } = req.body ?? {};
    if (!isId(childId)) return fail(res, 404, "child_not_found");
    if (!isLang(bookLang)) return fail(res, 400, "bad_language");
    const pageText = sample === true ? samplePages[bookLang] : text;
    const sampleKey = bookLang === "hi-IN" ? "sample" : `sample-${bookLang}`;
    const sourceKey = sample === true ? sampleKey : photoHash;
    if (sample !== true && photoHash != null && !PHOTO_HASH.test(photoHash)) return fail(res, 400, "bad_request");
    if (typeof pageText !== "string") return fail(res, 400, "text_missing");
    if (pageText.length > MAX_TEXT) return fail(res, 400, "text_too_long");

    const sentences = splitSentences(pageText);
    if (!sentences.length) return fail(res, 400, "text_missing");
    if (sentences.length > MAX_SENTENCES) return fail(res, 400, "text_too_long");

    const added = await store.addPage({
      familyId: req.familyId,
      childId,
      bookLang,
      title: [...sentences[0]].slice(0, 60).join(""),
      sentences,
      sourceKey,
    });
    // Nothing added: either this page exists already, or the child isn't in this family.
    const id = added ?? (sourceKey && (await store.findPage(req.familyId, childId, sourceKey)));
    if (!id) return fail(res, 404, "child_not_found");
    res.status(added ? 201 : 200).json({ id });
  });

  router.get("/", async (req, res) => {
    const { childId } = req.query;
    const child = isId(childId) && (await store.getChild(req.familyId, childId));
    if (!child) return fail(res, 404, "child_not_found");
    res.json(await store.listPages(req.familyId, childId));
  });

  router.get("/:id", async (req, res) => {
    const sentences = isId(req.params.id) ? await store.getSentences(req.familyId, req.params.id) : [];
    if (!sentences.length) return fail(res, 404, "page_not_found");
    res.json({ id: req.params.id, sentences: sentences.map(({ id, text, read, bookLang }) => ({ id, text, read, bookLang })) });
  });

  // The end-of-page report: { read, total, bookLang, text, audio, skipped, different, improved }.
  // Each list is [{ word, audio }].
  router.get("/:id/report", perFamily(20), async (req, res) => {
    const { id } = req.params;
    const sentences = isId(id) ? await store.getSentences(req.familyId, id) : [];
    if (!sentences.length) return fail(res, 404, "page_not_found");

    const read = sentences.filter((s) => s.read).length;
    const total = sentences.length;
    const { name, bookLang, parentLang } = sentences[0];
    if (!read) return res.json({ read, total, bookLang, text: null, audio: null, skipped: [], different: [], improved: [] });

    const report = pageReport(await store.getPageAttempts(req.familyId, id));
    const parts = reportMessage({ name, read, total, bookLang, parentLang, ...report });
    const lists = Object.fromEntries(Object.entries(report).map(([key, words]) => [key, words.slice(0, MAX_REPORT_WORDS)]));
    const words = [...lists.skipped, ...lists.different];
    const audio = await speech([...messagePieces(parts), ...wordPieces(words, bookLang)]);
    const sound = new Map(words.map((word, i) => [word, audio[parts.length + i]]));
    const withAudio = (list) => list.map((word) => ({ word, audio: sound.get(word) ?? null }));

    res.json({
      read,
      total,
      bookLang,
      text: parts.map((part) => part.text).join(" "),
      audio: complete(audio.slice(0, parts.length)),
      skipped: withAudio(lists.skipped),
      different: withAudio(lists.different),
      improved: withAudio(lists.improved),
    });
  });

  return router;
}
