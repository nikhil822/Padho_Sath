import { createHash } from "node:crypto";
import { Router } from "express";
import { samplePage } from "../lib/samplePage.js";
import { splitSentences } from "../lib/pageText.js";
import { fail, isId, perFamily, perIp, uploadOne } from "./shared.js";

const PHOTO_TYPES = ["image/jpeg", "image/png"];
const JOB_ID = /^[\w-]{1,64}$/;
const PHOTO_HASH = /^[0-9a-f]{64}$/;
const MAX_TEXT = 5000; // characters
const MAX_SENTENCES = 60;

export function pagesRouter({ store, takeCall, startPageJob, getPageJob }) {
  const router = Router();

  router.post("/photo", perIp(50), perFamily(5), uploadOne("photo", 10), async (req, res) => {
    const { childId } = req.body ?? {};
    const child = isId(childId) && (await store.getChild(req.familyId, childId));
    if (!child) return fail(res, 404, "child_not_found");
    if (!req.file?.size || !PHOTO_TYPES.includes(req.file.mimetype)) return fail(res, 400, "photo_missing");

    // The same photo again: open its page instead of paying to read it twice.
    const photoHash = createHash("sha256").update(req.file.buffer).digest("hex");
    const pageId = await store.findPage(req.familyId, childId, photoHash);
    if (pageId) return res.json({ pageId });

    if (!(await takeCall())) return fail(res, 429, "daily_limit");

    const jobId = await startPageJob({
      photo: req.file.buffer,
      mimeType: req.file.mimetype,
      language: child.reading_lang,
    });
    res.status(202).json({ jobId, photoHash });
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
    res.json({ id: req.params.id, sentences });
  });

  return router;
}
