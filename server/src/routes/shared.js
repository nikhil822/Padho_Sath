import multer from "multer";
import { rateLimit } from "express-rate-limit";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isId = (value) => typeof value === "string" && UUID.test(value);

export const AUDIO_TYPE = /^(audio\/[\w.+-]+|video\/(webm|mp4))$/;

// How many days the demo button has skipped ahead. 0 for real use.
export const toSkip = (value) => {
  const days = Number(value);
  return Number.isInteger(days) && days > 0 && days <= 30 ? days : 0;
};

export const fail = (res, status, code) => res.status(status).json({ error: code });

// There is no login. The browser makes a random family ID and sends it with every request.
export function requireFamily(req, res, next) {
  const id = req.get("x-family-id");
  if (!isId(id)) return fail(res, 401, "family_missing");
  req.familyId = id;
  next();
}

// Requests a minute from one network. Kept high, because a whole classroom can share one IP address.
export const perIp = (limit) => limiter({ limit });

// Requests a minute from one family. Use after requireFamily.
export const perFamily = (limit) => limiter({ limit, keyGenerator: (req) => req.familyId });

const limiter = (options) =>
  rateLimit({
    ...options,
    windowMs: 60_000,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => fail(res, 429, "too_many_requests"),
  });

// Memory storage: audio and photos are never written to disk.
const upload = (megabytes, files) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: megabytes * 1024 * 1024, files },
  });

export const uploadOne = (field, megabytes) => upload(megabytes, 1).single(field);
export const uploadMany = (field, megabytes, count) => upload(megabytes, count).array(field, count);
