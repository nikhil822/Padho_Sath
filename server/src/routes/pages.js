import { createHash } from "node:crypto";
import { Router } from "express";
import { samplePage } from "../lib/samplePage.js";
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

// One fingerprint for a lesson. The same photos in the same order give the same one.
function fingerprint(files) {
  const hashes = files.map((file) => sha256(file.buffer));
  return hashes.length === 1 ? hashes[0] : sha256(hashes.join());
}

export function pagesRouter({ store, takeCall, startPageJob, getPageJob, speak }) {
  const router = Router();
  const speech = createSpeech({ store, takeCall, speak });

  // One to five photos, in reading order. They become one page.
  router.post("/photo", perIp(50), perFamily(5), uploadMany("photo", 10, MAX_PHOTOS), async (req, res) => {
    const { childId } = req.body ?? {};
    const child = isId(childId) && (await store.getChild(req.familyId, childId));
    if (!child) return fail(res, 404, "child_not_found");
    const files = req.files ?? [];
    if (!files.length || !files.every((f) => f.size && PHOTO_TYPES.includes(f.mimetype))) return fail(res, 400, "photo_missing");

    // The same photos again: open their page instead of paying to read them twice.
    const photoHash = fingerprint(files);
    const pageId = await store.findPage(req.familyId, childId, photoHash);
    if (pageId) return res.json({ pageId });

    // Each photo is one paid call.
    for (const _ of files) {
      if (!(await takeCall())) return fail(res, 429, "daily_limit");
    }

    const jobIds = await Promise.all(
      files.map((file) =>
        startPageJob({ photo: file.buffer, mimeType: file.mimetype, language: child.reading_lang })
      )
    );
    res.status(202).json({ jobIds, photoHash });
  });

  router.get("/photo/:jobId", async (req, res) => {
    if (!JOB_ID.test(req.params.jobId)) return fail(res, 404, "job_not_found");
    res.json(await getPageJob(req.params.jobId));
  });

  // Body: { childId, text, photoHash } with the checked text, or { childId, sample: true }
  router.post("/", async (req, res) => {
    const { childId, text, photoHash, sample } = req.body ?? {};
    if (!isId(childId)) return fail(res, 404, "child_not_found");
    const pageText = sample === true ? samplePage : text;
    const sourceKey = sample === true ? "sample" : photoHash;
    if (sample !== true && photoHash != null && !PHOTO_HASH.test(photoHash)) return fail(res, 400, "bad_request");
    if (typeof pageText !== "string") return fail(res, 400, "text_missing");
    if (pageText.length > MAX_TEXT) return fail(res, 400, "text_too_long");

    const sentences = splitSentences(pageText);
    if (!sentences.length) return fail(res, 400, "text_missing");
    if (sentences.length > MAX_SENTENCES) return fail(res, 400, "text_too_long");

    const added = await store.addPage({
      familyId: req.familyId,
      childId,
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
    res.json({ id: req.params.id, sentences: sentences.map(({ id, text, read }) => ({ id, text, read })) });
  });

  // The end-of-page report: { read, total, text, audio, skipped, different, improved }.
  // Each list is [{ word, audio }].
  router.get("/:id/report", perFamily(20), async (req, res) => {
    const { id } = req.params;
    const sentences = isId(id) ? await store.getSentences(req.familyId, id) : [];
    if (!sentences.length) return fail(res, 404, "page_not_found");

    const read = sentences.filter((s) => s.read).length;
    const total = sentences.length;
    if (!read) return res.json({ read, total, text: null, audio: null, skipped: [], different: [], improved: [] });

    const report = pageReport(await store.getPageAttempts(req.familyId, id));
    const parts = reportMessage({ name: sentences[0].name, read, total, ...report });
    const lists = Object.fromEntries(Object.entries(report).map(([key, words]) => [key, words.slice(0, MAX_REPORT_WORDS)]));
    const words = [...lists.skipped, ...lists.different];
    const audio = await speech([...messagePieces(parts), ...wordPieces(words)]);
    const sound = new Map(words.map((word, i) => [word, audio[parts.length + i]]));
    const withAudio = (list) => list.map((word) => ({ word, audio: sound.get(word) ?? null }));

    res.json({
      read,
      total,
      text: parts.join(" "),
      audio: complete(audio.slice(0, parts.length)),
      skipped: withAudio(lists.skipped),
      different: withAudio(lists.different),
      improved: withAudio(lists.improved),
    });
  });

  return router;
}
