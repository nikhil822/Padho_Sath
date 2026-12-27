import multer from "multer";
import { rateLimit } from "express-rate-limit";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isId = (value) => typeof value === "string" && UUID.test(value);

export const fail = (res, status, code) => res.status(status).json({ error: code });

// There is no login. The browser makes a random family ID and sends it with every request.
export function requireFamily(req, res, next) {
  const id = req.get("x-family-id");
  if (!isId(id)) return fail(res, 401, "family_missing");
  req.familyId = id;
  next();
}

export const perIp = (limit) =>
  rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => fail(res, 429, "too_many_requests"),
  });

// Memory storage: audio and photos are never written to disk.
export const uploadOne = (field, megabytes) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: megabytes * 1024 * 1024, files: 1 },
  }).single(field);
