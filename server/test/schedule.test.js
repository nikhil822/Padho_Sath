import test from "node:test";
import assert from "node:assert/strict";
import { nextDayRecall, nextStep, planReviews } from "../src/lib/schedule.js";

const TEXT = "राम रोज़ सुबह स्कूल जाता है।";
const all = (changes = {}) =>
  ["राम", "रोज़", "सुबह", "स्कूल", "जाता", "है"].map((w) => ({ outcome: changes[w] ?? "correct" }));
const due = (word, stage = 0) => [{ id: "r1", word, stage }];
const plan = (changes, options = {}) => planReviews({ text: TEXT, outcomes: all(changes), before: null, due: [], ...options });

test("a correct word waits 3 days, then 7, then is done", () => {
  assert.deepEqual(nextStep(0, "correct"), { stage: 1, days: 3, done: false });
  assert.deepEqual(nextStep(1, "correct"), { stage: 2, days: 7, done: false });
  assert.equal(nextStep(2, "correct").done, true);
  for (const outcome of ["missed", "mismatch"]) assert.deepEqual(nextStep(2, outcome), { stage: 0, days: 1, done: false });
});

test("a missed word is saved for review, but common words aren't", () => {
  assert.deepEqual(plan({ सुबह: "missed", है: "missed" }), { results: [], hard: ["सुबह"] });
  assert.deepEqual(plan(), { results: [], hard: [] });
});

test("one mismatch changes nothing, two in a row do", () => {
  assert.deepEqual(plan({ सुबह: "mismatch" }), { results: [], hard: [] });
  assert.deepEqual(plan({ सुबह: "mismatch" }, { due: due("सुबह", 1) }), { results: [], hard: [] });
  const before = all({ सुबह: "mismatch" });
  assert.deepEqual(plan({ सुबह: "mismatch" }, { before }).hard, ["सुबह"]);
  assert.equal(plan({ सुबह: "mismatch" }, { before, due: due("सुबह", 1) }).results[0].next.stage, 0);
});

test("a due word is judged once, and isn't also added as a new one", () => {
  const { results, hard } = plan({ सुबह: "missed", स्कूल: "missed" }, { due: due("सुबह", 2) });
  assert.deepEqual(results, [{ id: "r1", word: "सुबह", stage: 2, outcome: "missed", next: { stage: 0, days: 1, done: false } }]);
  assert.deepEqual(hard, ["स्कूल"]);
  assert.equal(plan({}, { due: due("सुबह") }).results[0].outcome, "correct");
});

test("a word that appears twice must be read well both times", () => {
  const read = (...outcomes) =>
    planReviews({ text: "धीरे धीरे चलो।", outcomes: outcomes.map((outcome) => ({ outcome })), before: null, due: due("धीरे") }).results;
  assert.equal(read("correct", "missed", "correct")[0].outcome, "missed");
  assert.deepEqual(read("correct", "mismatch", "correct"), []);
  assert.equal(read("correct", "correct", "correct")[0].outcome, "correct");
});

test("next-day recall leaves out demos and later stages", () => {
  const row = (outcome, stage = 0, isDemo = false) => ({ outcome, stage, isDemo });
  const rows = [row("correct"), row("missed"), row("uncertain"), row("correct", 1), row("correct", 0, true)];
  assert.deepEqual(nextDayRecall(rows), { reviews: 2, correct: 1, rate: 0.5 });
  assert.equal(nextDayRecall([]).rate, null);
});
