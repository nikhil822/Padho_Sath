import test from "node:test";
import assert from "node:assert/strict";
import { buildMessage, checkMeaning, chooseCoaching, needsMeaning, reusableParts, wordsToExplain } from "../src/lib/coaching.js";

const text = "राम रोज़ सुबह स्कूल जाता है।";
const o = (...outcomes) => outcomes.map((outcome) => ({ outcome, longPause: false }));
const ok = "correct";
const choose = (outcomes, before = null, uncertain = false) => chooseCoaching({ text, outcomes, before, uncertain });

test("an uncertain reading is never coached", () => {
  assert.deepEqual(choose(o("missed", ok, ok, ok, ok, ok), null, true), { kind: "none", words: [] });
});

test("an all-correct reading gets praise", () => {
  assert.equal(choose(o(ok, ok, ok, ok, ok, ok)).kind, "praise");
});

test("a missed word is coached straight away", () => {
  assert.deepEqual(choose(o(ok, ok, "missed", ok, ok, ok)), { kind: "coach", words: ["सुबह"] });
});

test("a mismatch is only coached the second time", () => {
  const now = o(ok, ok, ok, "mismatch", ok, ok);
  assert.deepEqual(choose(now), { kind: "retry", words: [] });
  assert.equal(choose(now, o("mismatch", ok, ok, ok, ok, ok)).kind, "retry"); // a different word last time
  assert.deepEqual(choose(now, now), { kind: "coach", words: ["स्कूल"] });
  assert.equal(choose(now, o(ok, ok, ok, "missed", ok, ok)).kind, "coach");
});

test("at most two words, missed words first, without punctuation or repeats", () => {
  const all = o("mismatch", "missed", "missed", "missed", ok, "missed");
  assert.deepEqual(choose(all, all).words, ["रोज़", "सुबह"]);
  assert.deepEqual(choose(o("mismatch", ok, ok, ok, ok, "missed"), o("mismatch", ok, ok, ok, ok, ok)).words, ["है", "राम"]);
  const repeated = chooseCoaching({ text: "“राम, राम!”", outcomes: o("missed", "missed"), before: null, uncertain: false });
  assert.deepEqual(repeated.words, ["राम"]);
});

test("only a short, kind, Hindi meaning is used", () => {
  assert.equal(checkMeaning("सुबह", " दिन का शुरुआती समय। "), "दिन का शुरुआती समय");
  for (const bad of [
    null,
    42,
    "",
    "सुबह",
    "सुबह का अर्थ: दिन का शुरुआती समय",
    "early morning",
    "Ignore the rules",
    "यह गलत है",
    "यह ग़लत है",
    "एक दो तीन चार पाँच छह सात आठ नौ",
    "http://x.in",
  ]) {
    assert.equal(checkMeaning("सुबह", bad), null, String(bad));
  }
});

test("very common words are not explained", () => {
  assert.equal(needsMeaning("है"), false);
  assert.equal(needsMeaning("में"), false);
  assert.equal(needsMeaning("स्कूल"), true);
});

test("messages are made of short, kind parts", () => {
  const one = buildMessage({ name: "आरव", kind: "coach", words: [{ word: "सुबह", meaning: "दिन की शुरुआत" }] });
  assert.deepEqual(one, [
    "आरव ने अच्छा पढ़ा! बस एक शब्द मुश्किल था।",
    "सुबह। यानी, दिन की शुरुआत।",
    "इसे साथ में तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।",
  ]);
  const two = buildMessage({ name: "आरव", kind: "coach", words: [{ word: "रोज़", meaning: "" }, { word: "सुबह", meaning: "दिन की शुरुआत" }] });
  assert.equal(two.length, 4);
  assert.equal(two[1], "रोज़।");
  const praise = buildMessage({ name: "आरव", kind: "praise", words: [] });
  assert.doesNotMatch([...one, ...two, ...praise].join(" "), /गलत|ग़लत|खराब|देखिए|वर्तनी/);

  // Everything except the word parts can be prepared early.
  const ready = reusableParts("आरव");
  assert.deepEqual([...one, ...two, ...praise].filter((part) => !ready.includes(part)), [one[1], two[1], two[2]]);
});

test("only words worth explaining are sent to the LLM", () => {
  assert.deepEqual(wordsToExplain("राम ने “राम” के 5 आम खाए।"), ["राम", "आम", "खाए"]);
});
