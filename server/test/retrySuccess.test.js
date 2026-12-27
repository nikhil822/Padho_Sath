import test from "node:test";
import assert from "node:assert/strict";
import { retrySuccess } from "../src/lib/retrySuccess.js";

const read = (outcomes, { sentenceId = "a", day = "2026-12-27", uncertain = false } = {}) => ({
  sentenceId, day, uncertain, outcomes: outcomes.map((outcome) => ({ outcome, longPause: false })),
});

test("counts words that became correct on the next clear try", () => {
  const r = retrySuccess([
    read(["correct", "missed", "mismatch"]),
    read(["uncertain", "uncertain", "uncertain"], { uncertain: true }), // skipped
    read(["correct", "correct", "mismatch"]),
  ]);
  assert.deepEqual(r, { readings: 2, retried: 2, improved: 1, rate: 0.5 });
});

test("another day or another sentence is not a retry", () => {
  const r = retrySuccess([
    read(["missed"]),
    read(["correct"], { sentenceId: "b" }),
    read(["correct"], { day: "2026-12-28" }),
  ]);
  assert.equal(r.retried, 0);
  assert.equal(r.rate, null);
});
