// Checks the real queries. Needs an empty test database, never your real one:
//   TEST_DATABASE_URL=postgres://... npm test
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { connect } from "../src/db/connect.js";

const url = process.env.TEST_DATABASE_URL;

test("database queries", { skip: !url && "TEST_DATABASE_URL is not set" }, async (t) => {
  const { store, close } = connect(url);
  t.after(close);
  await store.setUp();
  await store.setUp(); // safe to repeat

  const familyId = randomUUID();
  const other = randomUUID();
  const child = await store.addChild({ familyId, name: "Test", parentLang: "hi-IN" });
  const page = { familyId, childId: child.id, bookLang: "en-IN", title: "राम", sentences: ["राम आया।", "सीता गई।"] };
  const pageId = await store.addPage(page);

  const sentences = await store.getSentences(familyId, pageId);
  assert.deepEqual(sentences.map((s) => [s.text, s.read]), [["राम आया।", false], ["सीता गई।", false]]);

  // Another family sees nothing and can add nothing.
  assert.equal(await store.getChild(other, child.id), null);
  assert.equal(await store.addPage({ ...page, familyId: other }), null);
  assert.deepEqual(await store.listPages(other, child.id), []);
  assert.deepEqual(await store.getSentences(other, pageId), []);
  assert.equal(await store.getSentence(other, sentences[0].id), null);

  // The book and the parent each have a language.
  assert.equal(await store.setParentLang(other, child.id, "en-IN"), false);
  assert.equal((await store.getSentence(familyId, sentences[0].id)).parentLang, "hi-IN");
  assert.equal(await store.setParentLang(familyId, child.id, "en-IN"), true);
  assert.equal((await store.getSentence(familyId, sentences[0].id)).parentLang, "en-IN");
  assert.equal(sentences[0].bookLang, "en-IN");

  // The same source gives one page per child, even if two requests arrive together.
  const sibling = await store.addChild({ familyId, name: "Sibling", parentLang: "hi-IN" });
  const twin = { ...page, childId: sibling.id, sourceKey: "sample" };
  const added = await Promise.all([store.addPage(twin), store.addPage(twin)]);
  const [twinId] = added.filter(Boolean);
  assert.equal(added.filter(Boolean).length, 1);
  assert.equal(await store.findPage(familyId, sibling.id, "sample"), twinId);
  assert.equal(await store.findPage(other, sibling.id, "sample"), null);
  assert.equal(await store.findPage(familyId, child.id, "sample"), null);
  assert.ok(await store.addPage({ ...page, childId: sibling.id })); // no source: always a new page

  // An uncertain attempt doesn't mark the sentence as read.
  const [{ id }] = sentences;
  const word = (outcome) => ({ word: "राम", outcome, longPause: false });
  await store.addAttempt(id, { words: [word("uncertain")], uncertain: true, accuracy: null });
  assert.equal((await store.listPages(familyId, child.id))[0].read, 0);
  await store.addAttempt(id, { words: [word("missed")], uncertain: false, accuracy: 0 });
  await store.addAttempt(id, { words: [word("correct")], uncertain: false, accuracy: 1 });
  assert.deepEqual(await store.listPages(familyId, child.id), [{ id: pageId, title: "राम", bookLang: "en-IN", total: 2, read: 1 }]);

  // Coaching sees the last clear attempt, and only for its own family.
  const latest = await store.addAttempt(id, { words: [word("mismatch")], uncertain: false, accuracy: 0 });
  const attempt = await store.getAttempt(familyId, latest);
  assert.deepEqual([attempt.name, attempt.text, attempt.uncertain], ["Test", "राम आया।", false]);
  assert.equal(attempt.outcomes[0].outcome, "mismatch");
  assert.equal(attempt.before[0].outcome, "correct");
  assert.equal(await store.getAttempt(other, latest), null);
  await store.markCoached(latest);
  assert.equal(await store.markPlayed(other, latest), false);
  assert.equal(await store.markPlayed(familyId, latest), true);
  const logged = (await store.listAttempts()).filter((a) => a.sentenceId === id).at(-1);
  assert.deepEqual([logged.coached, logged.played], [true, true]);

  const hash = randomUUID();
  assert.equal((await store.getSpeech([hash])).size, 0);
  await store.saveSpeech(hash, Buffer.from([1, 2, 255]));
  await store.saveSpeech(hash, Buffer.from([9])); // the first one stays
  assert.deepEqual([...(await store.getSpeech([hash, randomUUID()])).get(hash)], [1, 2, 255]);
  assert.deepEqual(attempt.meanings, {});
  await store.saveMeanings(id, { राम: "एक नाम", आया: "" });
  await store.saveMeanings(id, { राम: "कुछ और" }); // the newest one stays
  assert.deepEqual((await store.getAttempt(familyId, latest)).meanings, { राम: "कुछ और", आया: "" });
  assert.deepEqual((await store.getSentence(familyId, id)).meanings, { राम: "कुछ और", आया: "" });

  const pageAttempts = await store.getPageAttempts(familyId, pageId);
  assert.deepEqual(pageAttempts.map((a) => a.outcomes[0].outcome), ["missed", "correct", "mismatch"]);
  assert.deepEqual(await store.getPageAttempts(other, pageId), []);

  const saved = (await store.listAttempts()).filter((a) => a.sentenceId === id);
  assert.deepEqual(saved.map((a) => a.outcomes[0]), [
    { outcome: "uncertain", longPause: false },
    { outcome: "missed", longPause: false },
    { outcome: "correct", longPause: false },
    { outcome: "mismatch", longPause: false },
  ]);
  assert.match(saved[0].day, /^\d{4}-\d\d-\d\d$/);

  const readings = (await store.listReadings(1)).filter((r) => r.childId === child.id);
  assert.deepEqual(Object.keys(readings[0]).sort(), ["bookLang", "childId", "id", "outcomes", "text", "time"]); // no name
  assert.equal(readings.length, (await store.listAttempts()).length);
  assert.match(readings[0].time, /^\d\d:\d\d$/);
});

test("review words in the database", { skip: !url && "TEST_DATABASE_URL is not set" }, async (t) => {
  const { store, close } = connect(url);
  t.after(close);
  await store.setUp();
  const familyId = randomUUID();
  const { id: childId } = await store.addChild({ familyId, name: "Test", parentLang: "hi-IN" });
  const pageId = await store.addPage({ familyId, childId, bookLang: "hi-IN", title: "x", sentences: ["राम सुबह आया।", "सुबह हुई।"] });
  const [{ id: sentenceId }, { id: second }] = await store.getSentences(familyId, pageId);
  const words = ["राम", "सुबह", "आया"];
  const history = (skip, id = sentenceId) => store.getReadingHistory({ childId, sentenceId: id, words, skip });
  const save = (plan) => store.saveReviews({ childId, sentenceId, skip: 0, results: [], hard: [], ...plan });
  const before = (await store.listReviewResults()).length;

  await save({ hard: ["सुबह", "आया"] });
  assert.deepEqual(await history(0), { before: null, due: [] }); // not until tomorrow
  assert.deepEqual(await store.getReviews(childId, 0), { sentences: [], due: 0, waiting: 2, learned: 0 });
  const tomorrow = await store.getReviews(childId, 1);
  assert.deepEqual([tomorrow.due, tomorrow.sentences.length, tomorrow.sentences[0].words.toSorted()], [2, 1, ["आया", "सुबह"].toSorted()]);

  // Correct at stage 0, one demo day ahead: back three days after that.
  const step = async (word, skip, outcome, next) => {
    const { id, stage } = (await history(skip)).due.find((d) => d.word === word);
    await save({ skip, results: [{ id, stage, outcome, next }] });
  };
  await step("सुबह", 1, "correct", { stage: 1, days: 3, done: false });
  assert.deepEqual((await history(3)).due.map((d) => d.word), ["आया"]);
  assert.equal((await history(4, second)).due.find((d) => d.word === "सुबह").stage, 1);
  await step("सुबह", 4, "correct", { stage: 2, days: 7, done: false });
  await step("सुबह", 11, "correct", { stage: 2, days: 0, done: true });
  assert.equal((await store.getReviews(childId, 30)).learned, 1);

  await save({ hard: ["सुबह"] }); // hard again: starts over
  assert.equal((await store.getReviews(childId, 0)).learned, 0);
  assert.equal((await history(1)).due.find((d) => d.word === "सुबह").stage, 0);
  const logged = (await store.listReviewResults()).slice(before);
  assert.deepEqual(logged.map((r) => [r.stage, r.isDemo]).toSorted(), [[0, true], [1, true], [2, true]]);
});

test("the daily limit counts in the database", { skip: !url && "TEST_DATABASE_URL is not set" }, async (t) => {
  const { store, close } = connect(url);
  t.after(close);
  await store.setUp();
  assert.equal(await store.takeCall(1_000_000), true);
  assert.equal(await store.takeCall(1), false);
});
