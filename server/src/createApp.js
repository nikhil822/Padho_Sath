import express from "express";
import cors from "cors";
import multer from "multer";
import { readRouter } from "./routes/read.js";
import { SarvamError } from "./sarvam/stt.js";

// `transcribe` is passed in so tests can use a saved reply instead of calling Sarvam.
export function createApp({ express: expressFactory = express, transcribe, takeCall, clientOrigin }) {
  const app = expressFactory();
  app.set("trust proxy", 1); // Render sits in front, so read the real visitor IP
  app.use(cors({ origin: clientOrigin || false }));

  app.get("/api/health", (req, res) => res.json({ ok: true }));
  app.use("/api/read", readRouter({ transcribe, takeCall }));

  // Express needs all four arguments to treat this as the error handler.
  app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      const tooBig = err.code === "LIMIT_FILE_SIZE";
      return res.status(tooBig ? 413 : 400).json({ error: tooBig ? "audio_too_large" : "bad_upload" });
    }
    if (err instanceof SarvamError) {
      console.error(err.message); // status and code only, never audio or transcript
      return res.status(502).json({ error: "speech_service_failed" });
    }
    console.error(err);
    res.status(500).json({ error: "server_error" });
  });

  return app;
}
