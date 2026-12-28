import { Router } from "express";
import { fail, isId, toSkip } from "./shared.js";

export function reviewsRouter({ store }) {
  const router = Router();

  // Sentences holding the words that are due: { sentences: [{ id, text, words }], due, waiting, learned }.
  // The child reads the sentence through /api/read, which also moves its due words on.
  router.get("/", async (req, res) => {
    const { childId } = req.query;
    const child = isId(childId) && (await store.getChild(req.familyId, childId));
    if (!child) return fail(res, 404, "child_not_found");
    res.json(await store.getReviews(childId, toSkip(req.query.skip)));
  });

  return router;
}
