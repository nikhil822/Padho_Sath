import test from "node:test";
import assert from "node:assert/strict";
import { parseResults, savedIds, scoreAccuracy, toBlock } from "../src/lib/accuracy.js";

const reading = (outcomes, id = "1a2b3c4d-0000") => ({
  id, childId: "7c2e9999-0000", time: "14:05", bookLang: "hi-IN", text: "राम रोज़ सुबह स्कूल जाता है।",
  outcomes: outcomes.map((outcome) => ({ outcome })),
});
const GOOD = ["correct", "correct", "correct", "correct", "correct", "correct"];
const block = toBlock(reading(["correct", "mismatch", "missed", "correct", "correct", "correct"]));
const check = (text, ...misread) => misread.reduce((t, word) => t.replace(new RegExp(`(child:.*?${word})`), "$1*"), text.replace("child: ? ", "child: "));

test("a reading becomes a block that waits to be checked", () => {
  assert.equal(block, "[1a2b3c4d] reader 7c2e, 14:05, hi-IN\nchild: ? राम रोज़ सुबह स्कूल जाता है।\napp:     राम रोज़=mismatch सुबह=missed स्कूल जाता है।\n");
  assert.deepEqual([...savedIds(`# note\n${block}`)], ["1a2b3c4d"]);
  assert.equal(parseResults(block)[0].state, "waiting");
  assert.equal(toBlock(reading(["correct"])), null);
  assert.equal(scoreAccuracy(parseResults(block)).readings, 0);
});

test("counts what was caught, what slipped through and false alarms", () => {
  // Really misread: सुबह (marked) and जाता (not marked). रोज़ was read well but marked.
  const score = scoreAccuracy(parseResults(`# note\n\n${check(block, "सुबह", "जाता")}`));
  assert.deepEqual(score, { readers: 1, readings: 1, unclear: 0, misread: 2, caught: 1, wellRead: 4, falseAlarms: 1, falseMissed: 0 });
});

test("a reading the app couldn't judge is counted apart", () => {
  const unclear = check(toBlock(reading(GOOD.map(() => "uncertain"))), "सुबह");
  const score = scoreAccuracy(parseResults(unclear + check(block, "सुबह")));
  assert.deepEqual([score.readings, score.unclear, score.misread, score.caught], [2, 1, 1, 1]);
});

test("a star after a space or before the full stop is fine, and x leaves a reading out", () => {
  const words = (text) => parseResults(text)[0].words.filter((w) => w.misread).map((w) => w.word);
  const good = toBlock(reading(GOOD)).replace("? ", "");
  assert.deepEqual(words(good.replace("सुबह", "सुबह *").replace("है।", "है*।")), ["सुबह", "है।"]);
  assert.equal(parseResults(block.replace("?", "x"))[0].state, "left out");
});

test("a damaged file is reported, not counted wrongly", () => {
  assert.throws(() => parseResults(check(block).replace("child: राम", "child: ")), /1a2b3c4d.*words changed/);
  assert.throws(() => parseResults(block.replace("=missed", "=mised")), /mised/);
  assert.throws(() => parseResults(block.split("\n").slice(1).join("\n")), /should start a reading/);
});
