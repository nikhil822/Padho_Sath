// Run: node --test
import test from "node:test";
import assert from "node:assert/strict";
import { compareReading } from "../src/lib/compareReading.js";

const labels = (r) => r.words.map((w) => w.label);
const S = "राम रोज़ सुबह स्कूल जाता है।";

test("correct reading has no mistakes", () => {
  const r = compareReading(S, "राम रोज सुबह स्कूल जाता है");
  assert.equal(r.accuracy, 1);
  assert.deepEqual(r.practice, []);
});

test("skipped word is missed", () => {
  const r = compareReading(S, "राम रोज स्कूल जाता है");
  assert.deepEqual(r.practice, ["सुबह"]);
  assert.equal(r.words[2].label, "missed");
});

test("swapped word is different", () => {
  const r = compareReading(S, "राम रोज सुबह बाजार जाता है");
  assert.deepEqual(r.practice, ["स्कूल"]);
  assert.equal(r.words[3].label, "different");
});

test("small slip is close", () => {
  const r = compareReading(S, "राम रोज सुबह स्कूल जाती है");
  assert.equal(r.words[4].label, "close");
});

test("repeated word is extra, not a mistake", () => {
  const r = compareReading(S, "राम राम रोज सुबह स्कूल जाता है");
  assert.equal(r.accuracy, 1);
  assert.deepEqual(r.extras, ["राम"]);
});

test("different spacing is not a mistake", () => {
  assert.equal(compareReading("काम कर के आओ", "काम करके आओ").accuracy, 1);
  assert.equal(compareReading("काम करके आओ", "काम कर के आओ").accuracy, 1);
});

test("chandrabindu and anusvara match", () => {
  assert.equal(compareReading("माँ आई", "मां आई").accuracy, 1);
});

test("digits are not judged", () => {
  const r = compareReading("मेरे पास 5 आम हैं", "मेरे पास पांच आम हैं");
  assert.deepEqual(labels(r), ["correct", "correct", "unchecked", "correct", "correct"]);
});

test("long pause is flagged for practice", () => {
  const r = compareReading("राम स्कूल गया", "", [
    { text: "राम", start: 0, end: 0.4 },
    { text: "स्कूल", start: 2.6, end: 3.1 },
    { text: "गया", start: 3.2, end: 3.6 },
  ]);
  assert.equal(r.accuracy, 1);
  assert.deepEqual(r.practice, ["स्कूल"]);
});

test("silence marks every word missed", () => {
  const r = compareReading("राम घर गया", "");
  assert.deepEqual(labels(r), ["missed", "missed", "missed"]);
});

// Saaras returns null for the start or end of a word it couldn't time.
test("missing word times are not treated as a long pause", () => {
  const r = compareReading("राम स्कूल गया", "", [
    { text: "राम", start: 0, end: null },
    { text: "स्कूल", start: 2.6, end: 3.1 },
    { text: "गया", start: null, end: null },
  ]);
  assert.equal(r.accuracy, 1);
  assert.deepEqual(r.practice, []);
});

test("English spelling and short forms are not mistakes", () => {
  // Real Saaras output: it can write the long form, or the American spelling.
  for (const [printed, heard] of [
    ["The two brothers don't like cold weather.", "The two brothers do not like cold weather."],
    ["They do not run.", "They don’t run."],
    ["I can't see the sea.", "I cannot see the sea."],
    ["She won't come.", "She will not come."],
    ["We'll go, and they're hungry.", "We will go and they are hungry."],
    ["The colour of the butterfly is grey.", "The color of the butterfly is gray."],
    ["I've lost it and I'm sad.", "I have lost it and I am sad."],
    ["The farmer has a plough and she's his neighbour.", "The farmer has a plow and she is his neighbor."],
    ["It is late, so let's go.", "It's late, so let us go."],
    ["It's raining.", "Its raining."],
    ["He's near the centre.", "He's near the center."],
    ["Let's play with the tyre.", "Let's play with the tire."],
    ["Dr. Meena and Mr. Rao said OK.", "Doctor Meena and Mister Rao said okay."],
  ]) {
    assert.equal(compareReading(printed, heard).accuracy, 1, printed);
  }
  assert.equal(compareReading("I can run.", "I can't run.").words[1].label, "close"); // still a real difference
  assert.equal(compareReading("This is our house.", "This is or house.").words[2].label, "close");
});

test("Hindi words with two accepted spellings are not mistakes", () => {
  for (const [one, other] of [
    ["माँ ने पाँच रुपए दिए।", "माँ ने पाँच रुपये दिये"], // real Saaras output
    ["वे बहुत दुःखी हुए।", "वे बहुत दुखी हुए"], // real Saaras output
    ["बच्चे गये और नयी किताब लाये।", "बच्चे गए और नई किताब लाए"],
    ["मुझे हिन्दी चाहिये।", "मुझे हिंदी चाहिए"],
    ["लम्बा बन्दर अण्डा खाता है।", "लंबा बंदर अंडा खाता है"],
    ["सम्बन्ध और पङ्ख", "संबंध और पंख"],
    ["छः बजे", "छह बजे"],
  ]) {
    assert.equal(compareReading(one, other).accuracy, 1, one);
    assert.equal(compareReading(other, one).accuracy, 1, other);
  }
});

test("words that really differ are still noticed", () => {
  for (const [printed, heard] of [
    ["गए", "गया"], ["गई", "गए"], ["दिन", "दीन"], ["हिंदी", "हिंद"], ["बंदर", "अंदर"], ["रुपए", "रुपया"],
    ["he's", "he"], ["I've", "I"], ["centre", "enter"], ["tyre", "tired"], ["plough", "play"], ["its", "it"],
  ]) {
    assert.notEqual(compareReading(printed, heard).words[0].label, "correct", `${printed} / ${heard}`);
  }
});
