import { Router } from "express";
import { isParentLang } from "../lib/languages.js";
import { fail, isId } from "./shared.js";

export function childrenRouter({ store }) {
  const router = Router();

  router.post("/", async (req, res) => {
    const { name, parentLang, consent } = req.body ?? {};
    const nickname = typeof name === "string" ? name.trim() : "";
    if (!nickname || nickname.length > 40) return fail(res, 400, "name_missing");
    if (!isParentLang(parentLang)) return fail(res, 400, "bad_language");
    if (consent !== true) return fail(res, 400, "consent_missing");
    res.status(201).json(await store.addChild({ familyId: req.familyId, name: nickname, parentLang }));
  });

  // The parent changed their language.
  router.post("/:id/language", async (req, res) => {
    const { parentLang } = req.body ?? {};
    if (!isParentLang(parentLang)) return fail(res, 400, "bad_language");
    const found = isId(req.params.id) && (await store.setParentLang(req.familyId, req.params.id, parentLang));
    if (!found) return fail(res, 404, "child_not_found");
    res.json({ ok: true });
  });

  return router;
}
