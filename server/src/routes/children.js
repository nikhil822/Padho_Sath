import { Router } from "express";
import { fail } from "./shared.js";

const PARENT_LANGS = ["hi-IN", "en-IN"];

export function childrenRouter({ store }) {
  const router = Router();

  router.post("/", async (req, res) => {
    const { name, parentLang, consent } = req.body ?? {};
    const nickname = typeof name === "string" ? name.trim() : "";
    if (!nickname || nickname.length > 40) return fail(res, 400, "name_missing");
    if (!PARENT_LANGS.includes(parentLang)) return fail(res, 400, "bad_language");
    if (consent !== true) return fail(res, 400, "consent_missing");
    res.status(201).json(await store.addChild({ familyId: req.familyId, name: nickname, parentLang }));
  });

  return router;
}
