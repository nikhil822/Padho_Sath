import test from "node:test";
import assert from "node:assert/strict";
import { buildMessage, checkMeaning, chooseCoaching, needsMeaning, reusableParts, wordsToExplain } from "../src/lib/coaching.js";

const text = "राम रोज़ सुबह स्कूल जाता है।";
const o = (...outcomes) => outcomes.map((outcome) => ({ outcome, longPause: false }));
const ok = "correct";
const HI = { bookLang: "hi-IN", parentLang: "hi-IN" };
const texts = (parts) => parts.map((part) => part.text);
const build = (message) => texts(buildMessage({ ...HI, ...message }));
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
  assert.equal(checkMeaning("सुबह", " दिन का शुरुआती समय। ", "hi-IN"), "दिन का शुरुआती समय");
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
    assert.equal(checkMeaning("सुबह", bad, "hi-IN"), null, String(bad));
  }
});

test("very common words are not explained", () => {
  assert.equal(needsMeaning("है"), false);
  assert.equal(needsMeaning("में"), false);
  assert.equal(needsMeaning("The"), false);
  assert.equal(needsMeaning("स्कूल"), true);
  assert.equal(needsMeaning("morning"), true);
});

test("messages are made of short, kind parts", () => {
  const one = build({ name: "आरव", kind: "coach", words: [{ word: "सुबह", meaning: "दिन की शुरुआत" }] });
  assert.deepEqual(one, [
    "आरव ने अच्छा पढ़ा! बस एक शब्द मुश्किल था।",
    "सुबह। यानी, दिन की शुरुआत।",
    "इसे साथ में तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।",
  ]);
  const two = build({ name: "आरव", kind: "coach", words: [{ word: "रोज़", meaning: "" }, { word: "सुबह", meaning: "दिन की शुरुआत" }] });
  assert.equal(two.length, 4);
  assert.equal(two[1], "रोज़।");
  const praise = build({ name: "आरव", kind: "praise", words: [] });
  assert.doesNotMatch([...one, ...two, ...praise].join(" "), /गलत|ग़लत|खराब|देखिए|वर्तनी/);

  // Everything except the word parts can be prepared early.
  const ready = texts(reusableParts("आरव", "hi-IN"));
  assert.deepEqual([...one, ...two, ...praise].filter((part) => !ready.includes(part)), [one[1], two[1], two[2]]);
});

test("only words worth explaining are sent to the LLM", () => {
  assert.deepEqual(wordsToExplain("राम ने “राम” के 5 आम खाए।"), ["राम", "आम", "खाए"]);
});

test("the word is spoken in the book's language and the rest in the parent's", () => {
  const message = (bookLang, parentLang, word, meaning) =>
    buildMessage({ name: "Aarav", kind: "coach", words: [{ word, meaning }], bookLang, parentLang });
  assert.deepEqual(message("en-IN", "hi-IN", "morning", "सुबह"), [
    { text: "Aarav ने अच्छा पढ़ा! बस एक शब्द मुश्किल था।", lang: "hi-IN" },
    { text: "morning.", lang: "en-IN" },
    { text: "यानी, सुबह।", lang: "hi-IN" },
    { text: "इसे साथ में तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।", lang: "hi-IN" },
  ]);
  assert.deepEqual(message("hi-IN", "en-IN", "सुबह", "").map((p) => p.lang), ["en-IN", "hi-IN", "en-IN"]);
  assert.equal(message("en-IN", "en-IN", "morning", "early in the day")[1].text, "morning. It means, early in the day.");
});

test("a meaning must be in the parent's language", () => {
  assert.equal(checkMeaning("morning", "सुबह", "hi-IN"), "सुबह");
  assert.equal(checkMeaning("सुबह", "morning", "en-IN"), "morning");
  for (const [word, meaning, lang] of [["morning", "early day", "hi-IN"], ["सुबह", "सवेरा", "en-IN"], ["Morning", "the morning time", "en-IN"], ["x", "a bad thing", "en-IN"]]) {
    assert.equal(checkMeaning(word, meaning, lang), null, meaning);
  }
});

test("an Odia-speaking parent hears the word in the book's language and the rest in Odia", () => {
  const parts = buildMessage({ name: "Aarav", kind: "coach", words: [{ word: "morning", meaning: "ସକାଳ" }], bookLang: "en-IN", parentLang: "od-IN" });
  assert.deepEqual(parts.map((p) => p.lang), ["od-IN", "en-IN", "od-IN", "od-IN"]);
  assert.equal(parts[1].text, "morning.");
  assert.equal(parts[2].text, "ମାନେ, ସକାଳ।");
  assert.equal(checkMeaning("morning", "ସକାଳ।", "od-IN"), "ସକାଳ");
  for (const meaning of ["सुबह", "early", "ଭୁଲ କଥା"]) assert.equal(checkMeaning("morning", meaning, "od-IN"), null);
});

test("every parent language has every message", async () => {
  const { MESSAGES, PARENT_LANGS } = await import("../src/lib/languages.js");
  const { STRINGS } = await import("../../client/src/strings.js");
  const shape = (o) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? shape(v).map((x) => `${k}.${x}`) : [k])).filter((k) => k !== "demo.lang").sort();
  for (const lang of PARENT_LANGS) {
    assert.deepEqual(shape(MESSAGES[lang]), shape(MESSAGES["hi-IN"]), lang);
    assert.deepEqual(shape(STRINGS[lang]), shape(STRINGS["hi-IN"]), lang);
  }
});
