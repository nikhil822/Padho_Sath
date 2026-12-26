import express from "express";
import { createApp } from "./createApp.js";
import { createDailyLimit } from "./lib/dailyLimit.js";
import { transcribe } from "./sarvam/stt.js";

const { SARVAM_API_KEY, CLIENT_ORIGIN, DAILY_CALL_LIMIT, PORT } = process.env;

if (!SARVAM_API_KEY) {
  console.error("SARVAM_API_KEY is missing. Copy .env.example to .env and add your key.");
  process.exit(1);
}

const app = createApp({
  express,
  transcribe,
  takeCall: createDailyLimit(Number(DAILY_CALL_LIMIT) || 300),
  clientOrigin: CLIENT_ORIGIN,
});

const port = Number(PORT) || 3001;
app.listen(port, (err) => {
  if (err) throw err;
  console.log(`Server ready on port ${port}`);
});
