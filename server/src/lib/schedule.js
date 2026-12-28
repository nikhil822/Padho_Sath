// When hard words come back: after 1, 3 and 7 days. Fixed rules only.
import { needsMeaning, splitWords } from "./coaching.js";

export const DAYS = [1, 3, 7]; // the wait before the review at stage 0, 1 and 2

// Where a word goes after a review.
export function nextStep(stage, outcome) {
  if (outcome !== "correct") return { stage: 0, days: DAYS[0], done: false };
  if (stage >= DAYS.length - 1) return { stage, days: 0, done: true };
  return { stage: stage + 1, days: DAYS[stage + 1], done: false };
}

// How a word went, or null if we can't be sure yet.
// One mismatch may be a speech recognition slip. Two in a row is a real sign.
function judge(places, outcomes, before) {
  const is = (list, i, ...wanted) => wanted.includes(list?.[i]?.outcome);
  if (places.some((i) => is(outcomes, i, "missed"))) return "missed";
  if (places.some((i) => is(outcomes, i, "mismatch") && is(before, i, "mismatch", "missed"))) return "mismatch";
  return places.every((i) => is(outcomes, i, "correct")) ? "correct" : null;
}

/**
 * Works out what one clear reading means for the child's review words.
 * @param {{ text: string, outcomes: {outcome:string}[], before: {outcome:string}[]|null,
 *   due: { id: string, word: string, stage: number }[] }} reading
 *   before: the last clear reading of this sentence today. due: review words in this sentence that are due.
 * @returns {{ results: object[], hard: string[] }}
 *   results: due words that were judged. hard: other words to start reviewing.
 */
export function planReviews({ text, outcomes, before, due }) {
  const places = new Map(); // word -> its positions in the sentence
  splitWords(text).forEach((word, i) => word && places.set(word, [...(places.get(word) ?? []), i]));
  const judged = new Map([...places].map(([word, at]) => [word, judge(at, outcomes, before)]));

  const results = due
    .filter(({ word }) => judged.get(word))
    .map(({ id, word, stage }) => {
      const outcome = judged.get(word);
      return { id, word, stage, outcome, next: nextStep(stage, outcome) };
    });

  const dueWords = due.map(({ word }) => word);
  const hard = [...judged]
    .filter(([word, outcome]) => ["missed", "mismatch"].includes(outcome) && !dueWords.includes(word))
    .map(([word]) => word)
    .filter((word) => needsMeaning(word) && /\p{L}/u.test(word)); // "है" isn't worth a review
  return { results, hard };
}

// Next-day recall: of the first reviews (stage 0), how many were correct. Demo results don't count.
export function nextDayRecall(results) {
  const first = results.filter((r) => r.stage === 0 && !r.isDemo && r.outcome !== "uncertain");
  const correct = first.filter((r) => r.outcome === "correct").length;
  return { reviews: first.length, correct, rate: first.length ? correct / first.length : null };
}
