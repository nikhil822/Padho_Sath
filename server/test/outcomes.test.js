import test from "node:test";
import assert from "node:assert/strict";
import { compareReading } from "../src/lib/compareReading.js";
import { toOutcomes } from "../src/lib/outcomes.js";

const S = "राम रोज़ सुबह स्कूल जाता है।";
const assess = (heard, timed, expected = S) => toOutcomes(compareReading(expected, heard, timed));
const outcomes = (r) => r.words.map((w) => w.outcome);

function assertUncertain(r, reason) {
  assert.equal(r.uncertain, true);
  assert.equal(r.reason, reason);
  assert.equal(r.accuracy, null);
  assert.ok(r.words.every((w) => w.outcome === "uncertain" && !w.longPause));
}

test("a correct reading is all correct", () => {
  const r = assess("राम रोज सुबह स्कूल जाता है");
  assert.ok(outcomes(r).every((o) => o === "correct"));
  assert.deepEqual([r.uncertain, r.reason, r.accuracy], [false, null, 1]);
});

test("a swapped word and a small slip are both a possible mismatch", () => {
  assert.equal(outcomes(assess("राम रोज सुबह बाजार जाता है"))[3], "mismatch");
  assert.equal(outcomes(assess("राम रोज सुबह स्कूल जाती है"))[4], "mismatch");
});

test("a skipped word is missed", () => {
  assert.equal(outcomes(assess("राम रोज स्कूल जाता है"))[2], "missed");
});

test("no speech is uncertain, not six missed words", () => {
  assertUncertain(assess(""), "no_speech");
  assertUncertain(assess("।"), "no_speech");
});

test("unrelated speech is uncertain", () => {
  assertUncertain(assess("आज मौसम बहुत अच्छा है"), "unclear");
  assertUncertain(assess("मुझे खाना खाना है मम्मी"), "unclear");
});

test("exactly half matching is still judged, fewer than half is not", () => {
  const half = assess("राम रोज सुबह");
  assert.equal(half.uncertain, false);
  assert.deepEqual(outcomes(half).slice(3), ["missed", "missed", "missed"]);
  assertUncertain(assess("राम रोज"), "unclear");
});

test("small slips on every word are still judged", () => {
  const r = assess("रान रोग सुभा स्कल जाती हे");
  assert.equal(r.uncertain, false);
  assert.ok(outcomes(r).every((o) => o === "mismatch"));
});

test("a word with digits is uncertain, and doesn't affect the score", () => {
  const r = assess("मेरे पास पांच आम हैं", [], "मेरे पास 5 आम हैं");
  assert.equal(r.uncertain, false);
  assert.equal(outcomes(r)[2], "uncertain");
  assert.equal(r.accuracy, 1);
});

test("a long pause is a hint on a correct word", () => {
  const r = assess("", [
    { text: "राम", start: 0, end: 0.4 },
    { text: "स्कूल", start: 2.6, end: 3.1 },
    { text: "गया", start: 3.2, end: 3.6 },
  ], "राम स्कूल गया");
  assert.deepEqual(r.words[1], { word: "स्कूल", outcome: "correct", longPause: true });
});

test("heard words never leave the comparison", () => {
  assert.ok(!JSON.stringify(assess("राम राम रोज सुबह बाजार जाता है")).includes("बाजार"));
});
