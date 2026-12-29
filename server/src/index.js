import express from "express";
import { createApp } from "./createApp.js";
import { connect } from "./db/connect.js";
import { compareRetelling, explainWords, sameMeaning } from "./sarvam/llm.js";
import { transcribe } from "./sarvam/stt.js";
import { speak } from "./sarvam/tts.js";
import { getPageJob, startPageJob } from "./sarvam/vision.js";

const { CLIENT_ORIGIN, DAILY_CALL_LIMIT, DATABASE_URL, PORT } = process.env;

for (const name of ["SARVAM_API_KEY", "DATABASE_URL"]) {
  if (!process.env[name]) {
    console.error(`${name} is missing. Add it to server/.env, or to the server's settings on Render.`);
    process.exit(1);
  }
}

const { store } = connect(DATABASE_URL);
await store.setUp();

const dailyLimit = Number(DAILY_CALL_LIMIT) || 600;
const app = createApp({
  express,
  store,
  takeCall: () => store.takeCall(dailyLimit),
  transcribe,
  startPageJob,
  getPageJob,
  speak,
  explainWords,
  compareRetelling,
  sameMeaning,
  clientOrigin: CLIENT_ORIGIN,
});

const port = Number(PORT) || 3001;
app.listen(port, (err) => {
  if (err) throw err;
  console.log(`Server ready on port ${port}`);
});
