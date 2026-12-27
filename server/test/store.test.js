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
  const page = { familyId, childId: child.id, title: "राम", sentences: ["राम आया।", "सीता गई।"] };
  const pageId = await store.addPage(page);

  assert.equal((await store.getChild(familyId, child.id)).reading_lang, "hi-IN");
  const sentences = await store.getSentences(familyId, pageId);
  assert.deepEqual(sentences.map((s) => [s.text, s.read]), [["राम आया।", false], ["सीता गई।", false]]);

  // Another family sees nothing and can add nothing.
  assert.equal(await store.getChild(other, child.id), null);
  assert.equal(await store.addPage({ ...page, familyId: other }), null);
  assert.deepEqual(await store.listPages(other, child.id), []);
  assert.deepEqual(await store.getSentences(other, pageId), []);
  assert.equal(await store.getSentence(other, sentences[0].id), null);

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
  assert.deepEqual(await store.listPages(familyId, child.id), [{ id: pageId, title: "राम", total: 2, read: 1 }]);

  const saved = (await store.listAttempts()).filter((a) => a.sentenceId === id);
  assert.deepEqual(saved.map((a) => a.outcomes[0]), [
    { outcome: "uncertain", longPause: false },
    { outcome: "missed", longPause: false },
    { outcome: "correct", longPause: false },
  ]);
  assert.match(saved[0].day, /^\d{4}-\d\d-\d\d$/);
});

test("the daily limit counts in the database", { skip: !url && "TEST_DATABASE_URL is not set" }, async (t) => {
  const { store, close } = connect(url);
  t.after(close);
  await store.setUp();
  assert.equal(await store.takeCall(1_000_000), true);
  assert.equal(await store.takeCall(1), false);
});
