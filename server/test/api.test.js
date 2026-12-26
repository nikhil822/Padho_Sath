// These tests never call Sarvam.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createApp } from "../src/createApp.js";
import { createDailyLimit } from "../src/lib/dailyLimit.js";
import { SarvamError, transcribe } from "../src/sarvam/stt.js";

const sample = JSON.parse(readFileSync(new URL("./fixtures/stt-sample.json", import.meta.url)));

async function start(t, options = {}) {
  const app = createApp({ transcribe: async () => sample, takeCall: () => true, ...options });
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  return `http://localhost:${server.address().port}`;
}

function read(base, { id = "sample-1", type = "audio/webm", size = 10 } = {}) {
  const form = new FormData();
  form.append("sentenceId", id);
  form.append("audio", new Blob([new Uint8Array(size)], { type }), "reading.webm");
  return fetch(`${base}/api/read`, { method: "POST", body: form });
}

async function expectError(res, status, error) {
  assert.equal(res.status, status);
  assert.deepEqual(await res.json(), { error });
}

test("health check answers", async (t) => {
  const res = await fetch(`${await start(t)}/api/health`);
  assert.deepEqual(await res.json(), { ok: true });
});

test("a reading returns word results", async (t) => {
  const res = await read(await start(t));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.words[2], { word: "सुबह", outcome: "correct", longPause: true });
  assert.deepEqual(body.words[3], { word: "स्कूल", outcome: "mismatch", longPause: false });
  assert.equal(body.uncertain, false);
  assert.ok(!JSON.stringify(body).includes("बाज़ार")); // what the child said stays on the server
});

test("silence is uncertain, not a mistake", async (t) => {
  const base = await start(t, { transcribe: async () => ({ transcript: "", words: [] }) });
  const res = await read(base);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual([body.uncertain, body.reason, body.accuracy], [true, "no_speech", null]);
});

test("bad requests are refused without using a paid call", async (t) => {
  let calls = 0;
  const base = await start(t, { takeCall: () => ++calls });
  await expectError(await read(base, { id: "constructor" }), 404, "sentence_not_found");
  await expectError(await read(base, { type: "text/plain" }), 400, "audio_missing");
  await expectError(await read(base, { size: 0 }), 400, "audio_missing");
  await expectError(await read(base, { size: 5 * 1024 * 1024 + 1 }), 413, "audio_too_large");
  assert.equal(calls, 0);
});

test("daily limit stops the Sarvam call", async (t) => {
  const base = await start(t, { takeCall: createDailyLimit(1) });
  assert.equal((await read(base)).status, 200);
  await expectError(await read(base), 429, "daily_limit");
});

test("daily limit resets the next day", () => {
  let day = "2026-12-26";
  const takeCall = createDailyLimit(1, () => day);
  assert.equal(takeCall(), true);
  assert.equal(takeCall(), false);
  day = "2026-12-27";
  assert.equal(takeCall(), true);
});

test("one visitor can't send more than 10 readings a minute", async (t) => {
  const base = await start(t);
  for (let i = 0; i < 10; i++) assert.equal((await read(base)).status, 200);
  await expectError(await read(base), 429, "too_many_requests");
});

test("a Sarvam failure becomes a clear error", async (t) => {
  t.mock.method(console, "error", () => {});
  const base = await start(t, {
    transcribe: async () => { throw new SarvamError(503, "model_overloaded"); },
  });
  await expectError(await read(base), 502, "speech_service_failed");
});

test("the Sarvam request has the right fields and no keyterms", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json(sample));
  const input = { audio: Buffer.from("x"), mimeType: "audio/webm", language: "hi-IN" };
  const result = await transcribe(input);
  assert.equal(result.transcript, sample.transcript);
  assert.equal(result.words.length, 7);

  const [url, options] = mock.mock.calls[0].arguments;
  assert.equal(url, "https://api.sarvam.ai/speech-to-text");
  const { file, ...fields } = Object.fromEntries(options.body);
  assert.equal(file.type, "audio/webm");
  assert.deepEqual(fields, {
    model: "saaras:v4",
    mode: "verbatim",
    timestamp_granularity: "word",
    language_code: "hi-IN",
  });

  mock.mock.mockImplementation(async () =>
    Response.json({ error: { code: "insufficient_quota_error" } }, { status: 402 }));
  await assert.rejects(transcribe(input), { status: 402, code: "insufficient_quota_error" });
});
