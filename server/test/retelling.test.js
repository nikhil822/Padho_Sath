import test from "node:test";
import assert from "node:assert/strict";
import { checkQuestion, quotedPairs, rememberedSentences, retellMessage } from "../src/lib/retelling.js";

const sentences = ["राम स्कूल जाता है।", "रास्ते में एक पेड़ है।", "राम दाना देता है।"];
const HI = "hi-IN";
const FALLBACK = "पन्ने में और क्या-क्या हुआ था?";

test("a sentence is only considered with the child's own words", () => {
  const retelling = "राम स्कूल गया, रोज दाना देता था";
  const numbers = (told) => quotedPairs({ told }, { sentences, retelling }).map((pair) => pair.number);
  assert.deepEqual(numbers([{ number: 1, said: "राम स्कूल गया" }, { number: 3, said: "रोज़ दाना देता" }]), [1, 3]);
  for (const told of [
    [{ number: 2, said: "रास्ते में पेड़ था" }], // the child never said this
    [{ number: 1, said: "राम" }], // one word proves little
    [{ number: 1, said: "" }],
    [{ number: 9, said: "राम स्कूल गया" }, { number: 0, said: "राम स्कूल गया" }],
    "all",
  ]) {
    assert.deepEqual(numbers(told), []);
  }
  // The same words can't count for two sentences.
  assert.deepEqual(numbers([{ number: 1, said: "राम स्कूल गया" }, { number: 2, said: "राम स्कूल गया" }]), [1]);
  assert.deepEqual(quotedPairs(null, { sentences, retelling }), []);
});

test("a sentence is only shown if the second check agrees", () => {
  const pairs = [3, 1, 1].map((number) => ({ number, sentence: sentences[number - 1], said: "x" }));
  assert.deepEqual(rememberedSentences(pairs, [true, false, true]), [sentences[0], sentences[2]]);
  assert.deepEqual(rememberedSentences(pairs, [false, false, false]), []);
  assert.deepEqual(rememberedSentences(pairs, ["yes", 1, undefined]), []);
  assert.deepEqual(rememberedSentences(pairs, null), []); // the check failed
});

test("an unusable question is replaced by our own", () => {
  assert.equal(checkQuestion("पेड़ कहाँ है?", HI), "पेड़ कहाँ है?");
  for (const bad of ["Where is the tree?", "पेड़ वहाँ है।", "तुमने गलत क्यों बताया?", "?", null, undefined, "क्या ".repeat(40) + "?", "पेड़ है? घर है?"]) {
    assert.equal(checkQuestion(bad, HI), FALLBACK, String(bad));
  }
});

test("the message is kind whether or not anything matched", () => {
  const say = (remembered) => retellMessage({ name: "आरव", remembered, question: "पेड़ कहाँ है?", parentLang: HI }).map((p) => p.text);
  assert.deepEqual(say([sentences[0]]), ["आरव को पन्ने की बातें याद हैं! बहुत बढ़िया!", "अब उनसे यह सवाल पूछिए।", "पेड़ कहाँ है?"]);
  assert.equal(say([])[0], "आरव ने अपनी बात बताई। अच्छी कोशिश!");
});
