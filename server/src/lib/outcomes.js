// Turns compareReading's labels into the four outcomes the app shows and stores.
// Fixed rules only. When we can't be sure, we never count a mistake.

const OUTCOMES = {
  correct: "correct",
  close: "mismatch",
  different: "mismatch",
  missed: "missed",
  unchecked: "uncertain", // contains digits
};
const MIN_MATCH = 0.5; // below this share of matching words, don't judge the reading

/**
 * @param {ReturnType<import("./compareReading.js").compareReading>} comparison
 * @returns {{
 *   words: { word: string, outcome: "correct"|"mismatch"|"missed"|"uncertain", longPause: boolean }[],
 *   uncertain: boolean,
 *   reason: "no_speech"|"unclear"|null,
 *   accuracy: number|null
 * }} Heard words are left out on purpose, for the child's privacy.
 */
export function toOutcomes({ words, extras, accuracy }) {
  const checked = words.filter((w) => w.label !== "unchecked");
  const matched = checked.filter((w) => w.label === "correct" || w.label === "close");

  let reason = null;
  if (!extras.length && words.every((w) => !w.heard)) reason = "no_speech";
  else if (!checked.length || matched.length / checked.length < MIN_MATCH) reason = "unclear";

  const uncertain = reason !== null;
  return {
    words: words.map(({ word, label, longPause }) => ({
      word,
      outcome: uncertain ? "uncertain" : OUTCOMES[label],
      longPause: !uncertain && longPause,
    })),
    uncertain,
    reason,
    accuracy: uncertain ? null : accuracy,
  };
}
