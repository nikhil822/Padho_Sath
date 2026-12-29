import express from "express";
import cors from "cors";
import multer from "multer";
import { childrenRouter } from "./routes/children.js";
import { attemptsRouter, coachRouter } from "./routes/coach.js";
import { pagesRouter } from "./routes/pages.js";
import { readRouter } from "./routes/read.js";
import { retellRouter } from "./routes/retell.js";
import { reviewsRouter } from "./routes/reviews.js";
import { fail, perIp, requireFamily } from "./routes/shared.js";
import { speechRouter } from "./routes/speech.js";
import { SarvamError } from "./sarvam/request.js";

// The database and Sarvam calls are passed in, so tests can replace them.
// deps: { store, takeCall, transcribe, startPageJob, getPageJob, speak, explainWords, compareRetelling, sameMeaning }
export function createApp({ express: expressFactory = express, clientOrigin, ...deps }) {
  const app = expressFactory();
  app.set("trust proxy", 1); // Render sits in front, so read the real visitor IP
  app.use(cors({ origin: clientOrigin || false }));

  app.get("/api/health", (req, res) => res.json({ ok: true }));
  app.use("/api", perIp(600), requireFamily, express.json({ limit: "50kb" }));
  app.use("/api/children", childrenRouter(deps));
  app.use("/api/pages", pagesRouter(deps));
  app.use("/api/read", readRouter(deps));
  app.use("/api/retell", retellRouter(deps));
  app.use("/api/reviews", reviewsRouter(deps));
  app.use("/api/speech", speechRouter(deps));
  app.use("/api/coach", coachRouter(deps));
  app.use("/api/attempts", attemptsRouter(deps));

  // Express needs all four arguments to treat this as the error handler.
  app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      const tooBig = err.code === "LIMIT_FILE_SIZE";
      return tooBig ? fail(res, 413, "file_too_large") : fail(res, 400, "bad_upload");
    }
    if (err instanceof SarvamError) {
      console.error(err.message); // status and code only, never the content
      return fail(res, 502, "sarvam_failed");
    }
    if (err.status >= 400 && err.status < 500) return fail(res, err.status, "bad_request");
    // Not the whole error: a database error can contain a child's name.
    console.error(err.stack);
    fail(res, 500, "server_error");
  });

  return app;
}
