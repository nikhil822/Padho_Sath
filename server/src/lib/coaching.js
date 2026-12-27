// Decides what to say to the parent. Fixed rules and fixed sentences.
// The LLM only offers a word's meaning, and only if it passes checkMeaning.
import { compareReading, normalize } from "./compareReading.js";

const MAX_WORDS = 2;
const NEEDS_WORK = ["mismatch", "missed"];

// Too common to explain. "है, meaning..." would only confuse.
const COMMON = new Set(
  "है हैं हूँ हो था थे थी में पर से को का के की ने और या भी ही तो न ना यह ये वह वे एक इस उस कि जो कर उसे इसे मैं तुम हम आप नहीं बहुत माँ गए गया गई होता होती होते".split(" ").map(normalize)
);
const UNKIND = ["गलत", "ख़राब", "बुरा", "फेल", "बेवकूफ"].map(normalize);

// In the same order as saved outcomes, because compareReading does the splitting for both.
export const splitWords = (text) => compareReading(text, "").words.map((w) => clean(w.word));

const clean = (word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "");

/**
 * @param {{ text: string, outcomes: {outcome:string}[], before: {outcome:string}[]|null, uncertain: boolean }} attempt
 * @returns {{ kind: "none"|"praise"|"retry"|"coach", words: string[] }}
 *   none: we couldn't judge the reading. retry: only a first mismatch, so ask for another try.
 */
export function chooseCoaching({ text, outcomes, before, uncertain }) {
  if (uncertain) return { kind: "none", words: [] };

  const words = splitWords(text);
  const pick = (test) => words.filter((word, i) => word && test(outcomes[i]?.outcome, before?.[i]?.outcome));

  const missed = pick((now) => now === "missed");
  // One mismatch may be a speech recognition slip. Two in a row is worth practising.
  const again = pick((now, last) => now === "mismatch" && NEEDS_WORK.includes(last));
  const chosen = [...new Set([...missed, ...again])].slice(0, MAX_WORDS);

  if (chosen.length) return { kind: "coach", words: chosen };
  const anyMismatch = outcomes.some(({ outcome }) => outcome === "mismatch");
  return { kind: anyMismatch ? "retry" : "praise", words: [] };
}

export const needsMeaning = (word) => !COMMON.has(normalize(word));

// Returns a meaning that is safe to say aloud, or null.
export function checkMeaning(word, meaning) {
  if (typeof meaning !== "string") return null;
  const text = meaning.trim().replace(/[।.]+$/, "").trim();
  const words = text.split(/\s+/).map(normalize);
  if (text.length < 2 || text.length > 60 || words.length > 8) return null;
  if (!/^[\p{Script=Devanagari}\s,-]+$/u.test(text)) return null;
  if (words.includes(normalize(word))) return null; // explains nothing
  if (words.some((w) => UNKIND.includes(w))) return null;
  return text;
}

// The words worth explaining in a sentence.
export const wordsToExplain = (text) => [...new Set(splitWords(text))].filter((w) => w && !/\p{N}/u.test(w) && needsMeaning(w));

// Messages are made of short parts, spoken one after another. Only `word` parts are new
// each time. The rest are made once and reused, which is faster and cheaper.
// The wording works for a boy or a girl.
export const PARTS = {
  praise: (name) => `${name} ने यह वाक्य बहुत अच्छा पढ़ा। शाबाशी दीजिए!`,
  oneWord: (name) => `${name} ने अच्छा पढ़ा! बस एक शब्द मुश्किल था।`,
  twoWords: (name) => `${name} ने अच्छा पढ़ा! बस दो शब्द मुश्किल थे।`,
  word: (word, meaning) => (meaning ? `${word}। यानी, ${meaning}।` : `${word}।`),
  practiseOne: () => "इसे साथ में तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।",
  practiseTwo: () => "इन्हें साथ में तीन-तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।",
};

// words: [{ word, meaning }]. Returns the parts of the message, in order.
export function buildMessage({ name, kind, words }) {
  if (kind === "praise") return [PARTS.praise(name)];
  const one = words.length === 1;
  return [
    one ? PARTS.oneWord(name) : PARTS.twoWords(name),
    ...words.map(({ word, meaning }) => PARTS.word(word, meaning)),
    one ? PARTS.practiseOne() : PARTS.practiseTwo(),
  ];
}

// The parts that can be ready before the child reads.
export const reusableParts = (name) => [
  PARTS.praise(name), PARTS.oneWord(name), PARTS.twoWords(name), PARTS.practiseOne(), PARTS.practiseTwo(),
];
