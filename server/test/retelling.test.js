import test from "node:test";
import assert from "node:assert/strict";
import { checkRetelling, retellMessage } from "../src/lib/retelling.js";

const sentences = ["राम स्कूल जाता है।", "रास्ते में एक पेड़ है।", "राम दाना देता है।"];
const HI = "hi-IN";
const FALLBACK = "पन्ने में और क्या-क्या हुआ था?";
const check = (told, retelling, question = "पेड़ कहाँ है?") => checkRetelling({ told, question }, { sentences, retelling, parentLang: HI });

test("a sentence only counts with the child's own words", () => {
  const retelling = "राम स्कूल गया, रोज दाना देता था";
  assert.deepEqual(check([{ number: 3, said: "रोज़ दाना देता" }, { number: 1, said: "राम स्कूल गया" }], retelling).remembered, [sentences[0], sentences[2]]);
  for (const told of [
    [{ number: 2, said: "रास्ते में पेड़ था" }], // the child never said this
    [{ number: 1, said: "राम" }], // one word proves little
    [{ number: 1, said: "" }],
    [{ number: 9, said: "राम स्कूल गया" }, { number: 0, said: "राम स्कूल गया" }],
    "all",
  ]) {
    assert.deepEqual(check(told, retelling).remembered, []);
  }
  // The same words can't count for two sentences.
  assert.equal(check([{ number: 1, said: "राम स्कूल गया" }, { number: 2, said: "राम स्कूल गया" }], retelling).remembered.length, 1);
});

test("an unusable question is replaced by our own", () => {
  assert.equal(check([], "पता नहीं").question, "पेड़ कहाँ है?");
  for (const bad of ["Where is the tree?", "पेड़ वहाँ है।", "तुमने गलत क्यों बताया?", "?", null, "क्या ".repeat(40) + "?", "पेड़ है? घर है?"]) {
    assert.equal(check([], "पता नहीं", bad).question, FALLBACK, String(bad));
  }
  assert.deepEqual(checkRetelling(null, { sentences, retelling: "राम", parentLang: HI }), { remembered: [], question: FALLBACK });
});

test("the message is kind whether or not anything matched", () => {
  const say = (remembered) => retellMessage({ name: "आरव", remembered, question: "पेड़ कहाँ है?", parentLang: HI }).map((p) => p.text);
  assert.deepEqual(say([sentences[0]]), ["आरव को पन्ने की बातें याद हैं! बहुत बढ़िया!", "अब उनसे यह सवाल पूछिए।", "पेड़ कहाँ है?"]);
  assert.equal(say([])[0], "आरव ने अपनी बात बताई। अच्छी कोशिश!");
});
