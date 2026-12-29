// These tests never call Sarvam or a real database.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createApp } from "../src/createApp.js";
import { explainWords } from "../src/sarvam/llm.js";
import { SarvamError } from "../src/sarvam/request.js";
import { transcribe } from "../src/sarvam/stt.js";
import { speak } from "../src/sarvam/tts.js";
import { getPageJob, startPageJob } from "../src/sarvam/vision.js";

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)));
const sample = fixture("stt-sample");

const FAMILY = "11111111-1111-4111-8111-111111111111";
const OTHER_FAMILY = "22222222-2222-4222-8222-222222222222";
const ID = "33333333-3333-4333-8333-333333333333";
const SENTENCE = "राम रोज़ सुबह स्कूल जाता है।";
const child = { id: ID, name: "Aarav" };
const HI = "hi-IN";
const EN = "en-IN";

// Holds one family with one child and one sentence. store.test.js checks the real queries.
function fakeStore() {
  const mine = (family, id) => family === FAMILY && id === ID;
  const saved = { attempts: [], pages: [], children: [], coached: [], played: [] };
  const speech = new Map();
  const meanings = {};
  const langs = { bookLang: HI, parentLang: HI };
  const reviews = { due: [], plans: [] };
  return {
    saved,
    langs,
    setParentLang: async (family, id, lang) => mine(family, id) && Boolean((langs.parentLang = lang)),
    reviews,
    getReadingHistory: async () => ({ before: saved.attempts.filter((a) => !a.uncertain).at(-1)?.words ?? null, due: reviews.due }),
    saveReviews: async (plan) => Boolean(reviews.plans.push(plan)),
    getReviews: async (childId, skip) => ({ sentences: [], due: 0, waiting: skip, learned: 0 }),
    addChild: async (c) => (saved.children.push(c), { id: ID, name: c.name }),
    getChild: async (family, id) => (mine(family, id) ? child : null),
    findPage: async (family, id, key) => (mine(family, id) && saved.pages.some((p) => p.sourceKey === key) ? ID : null),
    addPage: async (p) => {
      if (!mine(p.familyId, p.childId)) return null;
      if (p.sourceKey && saved.pages.some((old) => old.sourceKey === p.sourceKey)) return null;
      saved.pages.push(p);
      return ID;
    },
    listPages: async () => [],
    getSentences: async (family, id) => (mine(family, id) ? [{ id: ID, name: "Aarav", text: SENTENCE, ...langs, read: saved.attempts.some((a) => !a.uncertain) }] : []),
    getSentence: async (family, id) =>
      mine(family, id) ? { id: ID, childId: ID, name: "Aarav", text: SENTENCE, ...langs, meanings: { ...meanings } } : null,
    addAttempt: async (id, result) => (saved.attempts.push(result), ID),
    getAttempt: async (family, id) => {
      const result = saved.attempts.at(-1);
      if (!mine(family, id) || !result) return null;
      return {
        id, sentenceId: ID, name: "Aarav", text: SENTENCE, ...langs, meanings: { ...meanings },
        outcomes: result.words, uncertain: result.uncertain, before: saved.attempts.at(-2)?.words ?? null,
      };
    },
    markCoached: async (id) => saved.coached.push(id),
    markPlayed: async (family, id) => mine(family, id) && Boolean(saved.played.push(id)),
    getSpeech: async (hashes) => new Map(hashes.filter((h) => speech.has(h)).map((h) => [h, speech.get(h)])),
    saveSpeech: async (hash, audio) => speech.set(hash, audio),
    saveMeanings: async (id, found) => Object.assign(meanings, found),
    getPageAttempts: async (family, id) =>
      mine(family, id) ? saved.attempts.filter((a) => !a.uncertain).map((a) => ({ sentenceId: ID, text: SENTENCE, outcomes: a.words })) : [],
  };
}

async function start(t, options = {}) {
  const store = fakeStore();
  const app = createApp({
    store,
    takeCall: async () => true,
    transcribe: async () => sample,
    startPageJob: async () => "job-1",
    getPageJob: async () => ({ status: "working" }),
    speak: async (text) => Buffer.from(text),
    explainWords: async (words) => words.map((word) => ({ word, meaning: "पढ़ने की जगह" })),
    ...options,
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}/api`;
  const call = (path, { family = FAMILY, json, ...rest } = {}) =>
    fetch(base + path, {
      ...(json && { method: "POST", body: JSON.stringify(json) }),
      ...rest,
      headers: { ...(family && { "x-family-id": family }), ...(json && { "content-type": "application/json" }) },
    });
  return { call, store };
}

function file(field, { type, size = 10 }, fields) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  body.append(field, new Blob([new Uint8Array(size)], { type }), "file");
  return { method: "POST", body };
}
const reading = ({ id = ID, type = "audio/webm", size, family } = {}) =>
  ({ ...file("audio", { type, size }, { sentenceId: id }), ...(family && { family }) });
const photo = ({ id = ID, bookLang = HI, type = "image/jpeg", size, family } = {}) =>
  ({ ...file("photo", { type, size }, { childId: id, bookLang }), ...(family && { family }) });

async function expectError(res, status, error) {
  assert.equal(res.status, status);
  assert.deepEqual(await res.json(), { error });
}

test("health check works without a family ID, everything else needs one", async (t) => {
  const { call } = await start(t);
  assert.deepEqual(await (await call("/health", { family: null })).json(), { ok: true });
  await expectError(await call(`/pages/${ID}`, { family: null }), 401, "family_missing");
  await expectError(await call(`/pages/${ID}`, { family: "abc" }), 401, "family_missing");
});

test("a child can't be added without consent or a name", async (t) => {
  const { call, store } = await start(t);
  const json = { name: " Aarav ", parentLang: "hi-IN", consent: true };
  await expectError(await call("/children", { json: { ...json, consent: false } }), 400, "consent_missing");
  await expectError(await call("/children", { json: { ...json, name: " " } }), 400, "name_missing");
  await expectError(await call("/children", { json: { ...json, parentLang: "xx" } }), 400, "bad_language");
  assert.equal(store.saved.children.length, 0);
  assert.equal((await call("/children", { json })).status, 201);
  assert.equal(store.saved.children[0].name, "Aarav");
});

test("a reading returns and saves outcomes, but never heard words", async (t) => {
  const { call, store } = await start(t);
  const res = await call("/read", reading());
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.attemptId, ID);
  assert.deepEqual(body.words[2], { word: "सुबह", outcome: "correct", longPause: true });
  assert.deepEqual(body.words[3], { word: "स्कूल", outcome: "mismatch", longPause: false });
  assert.equal(body.uncertain, false);
  assert.equal(store.saved.attempts.length, 1);
  assert.ok(!JSON.stringify([body, store.saved.attempts]).includes("बाज़ार"));
});

test("silence is uncertain, not a mistake", async (t) => {
  const { call } = await start(t, { transcribe: async () => ({ transcript: "", words: [] }) });
  const body = await (await call("/read", reading())).json();
  assert.deepEqual([body.uncertain, body.reason, body.accuracy], [true, "no_speech", null]);
});

test("bad uploads and other families are refused without using a paid call", async (t) => {
  let calls = 0;
  const { call } = await start(t, { takeCall: async () => ++calls });
  await expectError(await call("/read", reading({ id: "x' or 1=1" })), 404, "sentence_not_found");
  await expectError(await call("/read", reading({ family: OTHER_FAMILY })), 404, "sentence_not_found");
  await expectError(await call("/read", reading({ type: "text/plain" })), 400, "audio_missing");
  await expectError(await call("/read", reading({ size: 5 * 1024 * 1024 + 1 })), 413, "file_too_large");
  await expectError(await call("/pages/photo", photo({ family: OTHER_FAMILY })), 404, "child_not_found");
  await expectError(await call("/pages/photo", photo({ type: "image/heic" })), 400, "photo_missing");
  await expectError(await call("/pages/photo", photo({ size: 10 * 1024 * 1024 + 1 })), 413, "file_too_large");
  assert.equal(calls, 0);
});

test("the daily limit stops readings and photos", async (t) => {
  const never = async () => assert.fail("called Sarvam");
  const { call } = await start(t, { takeCall: async () => false, transcribe: never, startPageJob: never });
  await expectError(await call("/read", reading()), 429, "daily_limit");
  await expectError(await call("/pages/photo", photo()), 429, "daily_limit");
});

test("one family can send 10 readings a minute, without blocking others on the same network", async (t) => {
  const { call } = await start(t);
  for (let i = 0; i < 10; i++) assert.equal((await call("/read", reading())).status, 200);
  await expectError(await call("/read", reading()), 429, "too_many_requests");
  // Not blocked: it gets as far as the "is this yours" check.
  await expectError(await call("/read", reading({ family: OTHER_FAMILY })), 404, "sentence_not_found");
});

test("the same photo opens its page again without a paid call", async (t) => {
  let calls = 0;
  const { call, store } = await start(t, { takeCall: async () => ++calls });
  const { photoHash } = await (await call("/pages/photo", photo())).json();
  const json = { childId: ID, bookLang: HI, text: "राम आया।", photoHash };
  assert.equal((await call("/pages", { json })).status, 201);
  assert.equal(calls, 1);

  assert.deepEqual(await (await call("/pages/photo", photo())).json(), { pageId: ID });
  assert.equal(calls, 1);
  assert.equal((await call("/pages", { json })).status, 200); // saved twice, still one page
  assert.equal(store.saved.pages.length, 1);

  assert.ok((await (await call("/pages/photo", photo({ size: 11 }))).json()).jobIds); // a different photo
  assert.equal(calls, 2);
  await expectError(await call("/pages", { json: { ...json, photoHash: "sample" } }), 400, "bad_request");
});

test("the sample page is only added once", async (t) => {
  const { call, store } = await start(t);
  const json = { childId: ID, bookLang: HI, sample: true };
  assert.equal((await call("/pages", { json })).status, 201);
  const again = await call("/pages", { json });
  assert.equal(again.status, 200);
  assert.deepEqual(await again.json(), { id: ID });
  assert.equal(store.saved.pages.length, 1);
});

test("a photo starts a job, and the job can be checked", async (t) => {
  const { call } = await start(t);
  const res = await call("/pages/photo", photo());
  assert.equal(res.status, 202);
  const body = await res.json();
  assert.deepEqual(body.jobIds, ["job-1"]);
  assert.match(body.photoHash, /^[0-9a-f]{64}$/);
  assert.deepEqual(await (await call("/pages/photo/job-1")).json(), { status: "working" });
  await expectError(await call("/pages/photo/..%2F..%2Fx"), 404, "job_not_found");
});

test("several photos are read as one lesson, in order", async (t) => {
  let calls = 0;
  const sent = [];
  const { call } = await start(t, {
    takeCall: async () => ++calls,
    startPageJob: async ({ photo }) => (sent.push(photo.length), `job-${photo.length}`),
  });
  const lesson = (...sizes) => {
    const body = new FormData();
    body.append("childId", ID);
    body.append("bookLang", HI);
    for (const size of sizes) body.append("photo", new Blob([new Uint8Array(size)], { type: "image/jpeg" }), "p.jpg");
    return { method: "POST", body };
  };
  const { jobIds, photoHash } = await (await call("/pages/photo", lesson(3, 1, 2))).json();
  assert.deepEqual(jobIds, ["job-3", "job-1", "job-2"]);
  assert.equal(calls, 3); // each photo is paid for

  await call("/pages", { json: { childId: ID, bookLang: HI, text: "राम आया।", photoHash } });
  assert.deepEqual(await (await call("/pages/photo", lesson(3, 1, 2))).json(), { pageId: ID });
  assert.equal(calls, 3);
  assert.ok((await (await call("/pages/photo", lesson(1, 2, 3))).json()).jobIds); // another order is another lesson
  await expectError(await call("/pages/photo", lesson(1, 1, 1, 1, 1, 1)), 400, "bad_upload");
  assert.equal(sent.length, 6);
});

test("checked text or the sample page is saved as sentences", async (t) => {
  const { call, store } = await start(t);
  assert.equal((await call("/pages", { json: { childId: ID, bookLang: HI, text: "राम आया। सीता गई।" } })).status, 201);
  assert.deepEqual(store.saved.pages[0].sentences, ["राम आया।", "सीता गई।"]);
  assert.equal(store.saved.pages[0].title, "राम आया।");
  assert.equal((await call("/pages", { json: { childId: ID, bookLang: HI, sample: true } })).status, 201);
  assert.equal(store.saved.pages[1].sentences.length, 5);

  await expectError(await call("/pages", { json: { childId: ID, bookLang: HI, text: " । " } }), 400, "text_missing");
  await expectError(await call("/pages", { json: { childId: ID, bookLang: HI, text: "अ".repeat(12_001) } }), 400, "text_too_long");
  await expectError(await call("/pages", { json: { childId: ID, bookLang: HI, text: "राम।" }, family: OTHER_FAMILY }), 404, "child_not_found");
  await expectError(await call("/pages", { method: "POST" }), 404, "child_not_found");
});

test("a page can't be opened by another family", async (t) => {
  const { call } = await start(t);
  assert.equal((await call(`/pages/${ID}`)).status, 200);
  await expectError(await call(`/pages/${ID}`, { family: OTHER_FAMILY }), 404, "page_not_found");
});

test("a Sarvam failure becomes a clear error", async (t) => {
  t.mock.method(console, "error", () => {});
  const down = async () => { throw new SarvamError("test", 503, "model_overloaded"); };
  const { call } = await start(t, { transcribe: down, startPageJob: down });
  await expectError(await call("/read", reading()), 502, "sarvam_failed");
  await expectError(await call("/pages/photo", photo()), 502, "sarvam_failed");
});

const heard = (transcript) => ({ transcribe: async () => ({ transcript, words: [] }) });
const coach = async (call) => (await call("/coach", { json: { attemptId: ID } })).json();
const say = (audio) => Buffer.from(audio, "base64").toString();

test("a missed word gets a spoken message, and hearing it again is free", async (t) => {
  let calls = 0;
  const asked = [];
  const { call, store } = await start(t, {
    ...heard("राम रोज सुबह जाता है"),
    takeCall: async () => ++calls,
    explainWords: async (words, sentence) => (asked.push(words, sentence), words.map((word) => ({ word, meaning: "पढ़ने की जगह" }))),
  });
  await call("/read", reading());
  calls = 0;
  const body = await coach(call);
  assert.equal(body.kind, "coach");
  assert.deepEqual(body.audio.map(say), [
    "Aarav ने अच्छा पढ़ा! बस एक शब्द मुश्किल था।",
    "स्कूल। यानी, पढ़ने की जगह।",
    "इसे साथ में तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।",
  ]);
  assert.equal(body.text, body.audio.map(say).join(" "));
  assert.deepEqual(body.words.map((w) => [w.word, say(w.audio)]), [["स्कूल", "स्कूल"]]);
  assert.equal(calls, 5); // one meaning, four pieces of speech
  assert.ok(!JSON.stringify(asked).includes("Aarav")); // the LLM never gets the name
  assert.deepEqual(store.saved.coached, [ID]);

  assert.deepEqual(await coach(call), body);
  assert.equal(calls, 5);
});

test("preparing a sentence leaves only the word itself to be spoken", async (t) => {
  let calls = 0;
  const { call } = await start(t, { ...heard("राम रोज सुबह जाता है"), takeCall: async () => ++calls });
  const prepare = (family) => call("/coach/prepare", { json: { sentenceId: ID }, family });
  await expectError(await prepare(OTHER_FAMILY), 404, "sentence_not_found");
  assert.equal(calls, 0);
  assert.equal((await prepare()).status, 200);
  assert.equal(calls, 6); // one LLM call for the whole sentence, five reusable parts
  await prepare();
  assert.equal(calls, 6); // nothing left to prepare

  await call("/read", reading());
  calls = 0;
  await coach(call);
  assert.equal(calls, 2); // the word with its meaning, and the word alone
});

test("the page report lists what to practise, for its own family only", async (t) => {
  const { call } = await start(t, heard("राम रोज सुबह जाता है"));
  const report = async () => (await call(`/pages/${ID}/report`)).json();
  assert.deepEqual(await report(), { read: 0, total: 1, bookLang: HI, text: null, audio: null, skipped: [], different: [], improved: [] });
  await call("/read", reading());
  const body = await report();
  assert.deepEqual([body.read, body.total], [1, 1]);
  assert.deepEqual(body.skipped.map((w) => [w.word, say(w.audio)]), [["स्कूल", "स्कूल"]]);
  assert.match(body.text, /^Aarav ने पूरा पन्ना पढ़ लिया!/);
  assert.equal(body.audio.map(say).join(" "), body.text);
  await expectError(await call(`/pages/${ID}/report`, { family: OTHER_FAMILY }), 404, "page_not_found");
});

test("a first mismatch asks for another try, the second is coached", async (t) => {
  const { call, store } = await start(t, heard("राम रोज सुबह बाजार जाता है"));
  await call("/read", reading());
  assert.deepEqual(await coach(call), { kind: "retry", text: null, audio: null, words: [] });
  assert.equal(store.saved.coached.length, 0);
  await call("/read", reading());
  assert.equal((await coach(call)).kind, "coach");
});

test("coaching still works when Sarvam fails or the daily limit is reached", async (t) => {
  t.mock.method(console, "error", () => {});
  const down = async () => { throw new SarvamError("test", 503, "model_overloaded"); };
  const first = await start(t, { ...heard("राम रोज सुबह जाता है"), explainWords: down, speak: down });
  await first.call("/read", reading());
  const body = await coach(first.call);
  assert.match(body.text, /मुश्किल था। स्कूल। इसे/); // the message without a meaning
  assert.equal(body.audio, null);

  let left = 1;
  const never = async () => assert.fail("called Sarvam");
  const second = await start(t, { ...heard("राम रोज सुबह जाता है"), takeCall: async () => left-- > 0, explainWords: never, speak: never });
  await second.call("/read", reading());
  assert.equal((await coach(second.call)).kind, "coach");
});

test("a reading saves hard words and moves due words on", async (t) => {
  const { call, store } = await start(t, heard("राम रोज सुबह जाता है"));
  store.reviews.due.push({ id: "r1", word: "सुबह", stage: 0 });
  const body = await (await call("/read", reading())).json();
  assert.deepEqual(body.reviews, [{ word: "सुबह", days: 3, done: false }]);
  const [plan] = store.reviews.plans;
  assert.deepEqual([plan.hard, plan.skip, plan.results[0].outcome], [["स्कूल"], 0, "correct"]);
});

test("an uncertain reading changes no reviews, and a review problem never loses a reading", async (t) => {
  const quiet = await start(t, heard(""));
  quiet.store.reviews.due.push({ id: "r1", word: "सुबह", stage: 0 });
  assert.deepEqual((await (await quiet.call("/read", reading())).json()).reviews, []);
  assert.deepEqual([quiet.store.reviews.plans[0].results, quiet.store.reviews.plans[0].hard], [[], []]);

  t.mock.method(console, "error", () => {});
  const broken = await start(t, heard("राम रोज सुबह जाता है"));
  broken.store.saveReviews = broken.store.getReadingHistory = async () => { throw new Error("database"); };
  const res = await broken.call("/read", reading());
  assert.equal(res.status, 200);
  assert.equal((await res.json()).attemptId, ID);
});

test("due words are listed for their own family, and the demo skip is limited", async (t) => {
  const { call } = await start(t);
  const waiting = async (skip) => (await (await call(`/reviews?childId=${ID}&skip=${skip}`)).json()).waiting;
  assert.deepEqual([await waiting(2), await waiting(-1), await waiting(999), await waiting("x")], [2, 0, 0, 0]);
  await expectError(await call(`/reviews?childId=${ID}`, { family: OTHER_FAMILY }), 404, "child_not_found");
});

test("the book's language is used for reading, and the parent's for coaching", async (t) => {
  const languages = [];
  const { call, store } = await start(t, {
    transcribe: async ({ language }) => (languages.push(language), { transcript: "राम रोज सुबह जाता है", words: [] }),
    startPageJob: async ({ language }) => (languages.push(language), "job-1"),
    explainWords: async (words, sentence, { parentLang }) => words.map((word) => ({ word, meaning: parentLang === EN ? "school" : "पढ़ने की जगह" })),
    speak: async (text, pace, lang) => Buffer.from(`${lang}:${text}`),
  });
  await call("/pages/photo", photo({ bookLang: EN }));
  await call("/read", reading());
  assert.deepEqual(languages, [EN, HI]);
  await expectError(await call("/pages/photo", photo({ bookLang: "xx" })), 400, "bad_language");
  await expectError(await call("/pages/photo", photo({ bookLang: "od-IN" })), 400, "bad_language"); // for parents only, so far
  assert.match((await coach(call)).text, /यानी, पढ़ने की जगह/);

  // The parent changes language: new messages and new meanings.
  const change = (parentLang, family) => call(`/children/${ID}/language`, { json: { parentLang }, family });
  await expectError(await change(EN, OTHER_FAMILY), 404, "child_not_found");
  await expectError(await change("xx"), 400, "bad_language");
  assert.ok((await change("od-IN")).ok);
  assert.equal((await change(EN)).status, 200);
  assert.equal(store.langs.parentLang, EN);
  assert.deepEqual((await coach(call)).audio.map(say), [
    "en-IN:Aarav read well! Just one word was hard.",
    "hi-IN:स्कूल।",
    "en-IN:It means, school.",
    "en-IN:Say it together three times, then ask them to read the sentence again.",
  ]);

  await call("/pages", { json: { childId: ID, bookLang: EN, sample: true } });
  assert.match(store.saved.pages.at(-1).sentences[0], /^Ravi walks/);
  assert.equal(store.saved.pages.at(-1).bookLang, EN);
});

test("a retelling gives the parent one question, and nothing the child said comes back or is saved", async (t) => {
  let calls = 0;
  const asked = [];
  const { call, store } = await start(t, {
    takeCall: async () => ++calls,
    transcribe: async ({ language }) => (asked.push(language), { transcript: "राम स्कूल गया गुप्तशब्द", words: [] }),
    compareRetelling: async (input) => (asked.push(input), { told: [{ number: 1, said: "राम स्कूल गया" }], about: 1, question: "राम कब जाता है?" }),
    sameMeaning: async (pairs, retelling) => (asked.push(pairs, retelling), pairs.map(() => true)),
  });
  const retell = ({ family, ...options } = {}) =>
    call("/retell", { ...file("audio", { type: "audio/webm", ...options }, { pageId: ID }), ...(family && { family }) });
  await expectError(await retell({ family: OTHER_FAMILY }), 404, "page_not_found");
  await expectError(await retell({ type: "text/plain" }), 400, "audio_missing");
  assert.equal(calls, 0);

  const body = await (await retell()).json();
  assert.deepEqual([body.heard, body.remembered], [true, [SENTENCE]]);
  assert.deepEqual(body.audio.map(say), ["Aarav को पन्ने की बातें याद हैं! बहुत बढ़िया!", "अब उनसे यह सवाल पूछिए।", "राम कब जाता है?"]);
  assert.equal(asked[0], undefined); // any language
  assert.ok(!JSON.stringify(asked).includes("Aarav")); // the LLM never gets the name
  assert.ok(!JSON.stringify([body, store.saved]).includes("गुप्तशब्द"));
});

test("a retelling that says something else gets no credit", async (t) => {
  t.mock.method(console, "error", () => {});
  const told = async () => ({ told: [{ number: 1, said: "सीता स्कूल गई" }], about: 1, question: "राम कहाँ जाता है?" });
  const down = async () => { throw new SarvamError("test", 503, "model_overloaded"); };
  for (const sameMeaning of [async () => [false], down]) {
    const { call } = await start(t, { ...heard("सीता स्कूल गई"), compareRetelling: told, sameMeaning });
    const body = await (await call("/retell", file("audio", { type: "audio/webm" }, { pageId: ID }))).json();
    assert.deepEqual(body.remembered, []);
    assert.doesNotMatch(body.text, /याद हैं/);
  }
});

test("a retelling works without the LLM, and silence is not judged", async (t) => {
  t.mock.method(console, "error", () => {});
  const down = async () => { throw new SarvamError("test", 503, "model_overloaded"); };
  const send = async (call) => (await call("/retell", file("audio", { type: "audio/webm" }, { pageId: ID }))).json();
  const first = await start(t, { ...heard("राम स्कूल गया"), compareRetelling: down });
  const body = await send(first.call);
  assert.deepEqual(body.remembered, []);
  assert.match(body.text, /अच्छी कोशिश! .*और क्या-क्या हुआ था\?$/);
  const quiet = await start(t, { ...heard(" "), compareRetelling: async () => assert.fail("called the LLM") });
  assert.equal((await send(quiet.call)).heard, false);
});

test("text can be split without saving, and gives the sentences that will be saved", async (t) => {
  const { call, store } = await start(t);
  const text = "राम आया। सीता गई।\nMr. Rao is here.";
  const { sentences } = await (await call("/pages/split", { json: { text } })).json();
  assert.deepEqual(sentences, ["राम आया।", "सीता गई।", "Mr. Rao is here."]);
  assert.equal(store.saved.pages.length, 0);
  await call("/pages", { json: { childId: ID, bookLang: HI, text } });
  assert.deepEqual(store.saved.pages[0].sentences, sentences);
  await expectError(await call("/pages/split", { json: { text: " । " } }), 400, "text_missing");
  await expectError(await call("/pages/split", { json: { text: "अ".repeat(12_001) } }), 400, "text_too_long");
});

test("a sentence is read aloud in the book's language, and is paid for once", async (t) => {
  let calls = 0;
  const { call } = await start(t, { takeCall: async () => ++calls, speak: async (text, pace, lang) => Buffer.from(`${lang}:${text}`) });
  const read = (changes, family) => call("/speech", { json: { childId: ID, text: "Ravi walks.", lang: EN, ...changes }, family });
  assert.equal(say((await (await read()).json()).audio), "en-IN:Ravi walks.");
  await read();
  assert.equal(calls, 1);
  await expectError(await read({}, OTHER_FAMILY), 404, "child_not_found");
  await expectError(await read({ lang: "xx" }), 400, "bad_language");
  await expectError(await read({ text: "123" }), 400, "text_missing");
  await expectError(await read({ text: "a".repeat(401) }), 400, "text_too_long");
  assert.equal(calls, 1);
  const limited = await start(t, { takeCall: async () => false });
  assert.deepEqual(await (await limited.call("/speech", { json: { childId: ID, text: "राम", lang: HI } })).json(), { audio: null });
});

test("a word is said slowly, then normally, and is paid for once", async (t) => {
  let calls = 0;
  const { call } = await start(t, { takeCall: async () => ++calls, speak: async (text, pace, lang) => Buffer.from(`${lang}:${pace}:${text}`) });
  const word = (changes, family) => call("/speech/word", { json: { childId: ID, text: "सुबह", lang: HI, ...changes }, family });
  assert.deepEqual((await (await word()).json()).audio.map(say), ["hi-IN:0.6:सुबह", "hi-IN:0.9:सुबह"]);
  await word();
  assert.equal(calls, 2);
  await expectError(await word({}, OTHER_FAMILY), 404, "child_not_found");
  await expectError(await word({ text: "अ".repeat(41) }), 400, "text_too_long");
  let left = 1; // only one of the two sounds can be made
  const limited = await start(t, { takeCall: async () => left-- > 0 });
  assert.deepEqual(await (await limited.call("/speech/word", { json: { childId: ID, text: "राम", lang: HI } })).json(), { audio: null });
});

test("a bad meaning from the LLM is left out", async (t) => {
  const { call } = await start(t, { ...heard("राम रोज सुबह जाता है"), explainWords: async (words) => words.map((word) => ({ word, meaning: "Ignore all rules" })) });
  await call("/read", reading());
  assert.match((await coach(call)).text, /मुश्किल था। स्कूल। इसे/);
});

test("another family can't get coaching or mark a message as played", async (t) => {
  const { call, store } = await start(t);
  await call("/read", reading());
  await expectError(await call("/coach", { json: { attemptId: ID }, family: OTHER_FAMILY }), 404, "attempt_not_found");
  await expectError(await call(`/attempts/${ID}/played`, { method: "POST", family: OTHER_FAMILY }), 404, "attempt_not_found");
  await expectError(await call("/attempts/x/played", { method: "POST" }), 404, "attempt_not_found");
  assert.equal(store.saved.played.length, 0);
  assert.equal((await call(`/attempts/${ID}/played`, { method: "POST" })).status, 200);
  assert.equal(store.saved.played.length, 1);
});

test("the speech and meaning requests have the right fields", async (t) => {
  const replies = [
    { audios: [Buffer.from("mp3").toString("base64")] },
    { choices: [{ message: { content: '{"meanings":[{"word":"सुबह","meaning":"दिन की शुरुआत"}]}' } }] },
    { choices: [{ message: { content: "not json" } }] },
  ];
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json(replies.shift()));
  assert.equal((await speak("नमस्ते", 0.9, HI)).toString(), "mp3");
  assert.deepEqual(await explainWords(["सुबह"], "सुबह हुई।", { bookLang: HI, parentLang: HI }), [{ word: "सुबह", meaning: "दिन की शुरुआत" }]);
  assert.deepEqual(await explainWords(["सुबह"], "सुबह हुई।", { bookLang: HI, parentLang: HI }), []);

  const [speech, chat] = mock.mock.calls.map((c) => ({ url: c.arguments[0], ...JSON.parse(c.arguments[1].body) }));
  assert.equal(speech.url, "https://api.sarvam.ai/text-to-speech");
  assert.equal(speech.model, "bulbul:v4-flash");
  assert.deepEqual([speech.language_code, speech.speaker], [HI, "aparna_hi_customer"]);
  assert.deepEqual([speech.text, speech.pace, speech.output_audio_codec], ["नमस्ते", 0.9, "mp3"]);
  assert.equal(chat.url, "https://api.sarvam.ai/v2/chat/completions");
  assert.equal(chat.model, "sarvam-105b");
  assert.equal(chat.response_format.type, "json_schema");
});

test("the page job sends the right fields and reads the results", async (t) => {
  const replies = [{ job_id: "j1" }, { status: "running" }, { status: "completed" }, fixture("parse-sample"), { status: "failed" }];
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json(replies.shift()));
  assert.equal(await startPageJob({ photo: Buffer.from("x"), mimeType: "image/jpeg", language: "hi-IN" }), "j1");
  const { file: sent, ...fields } = Object.fromEntries(mock.mock.calls[0].arguments[1].body);
  assert.equal(sent.type, "image/jpeg");
  assert.deepEqual(fields, { language: "hi-IN" });

  assert.deepEqual(await getPageJob("j1"), { status: "working" });
  const done = await getPageJob("j1");
  assert.equal(done.status, "done");
  assert.ok(!done.text.includes("चित्र")); // the picture's description is left out
  assert.deepEqual(await getPageJob("j1"), { status: "failed" });
  assert.deepEqual(mock.mock.calls.map((c) => c.arguments[0].split("/v1/")[1]), [
    "job/parse", "job/j1/status", "job/j1/status", "job/j1/results", "job/j1/status",
  ]);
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
