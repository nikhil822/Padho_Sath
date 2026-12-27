// Decides what to say to the parent. Fixed rules and fixed sentences.
// The LLM only offers a word's meaning, and only if it passes checkMeaning.
import { compareReading, normalize } from "./compareReading.js";

const MAX_WORDS = 2;
const NEEDS_WORK = ["mismatch", "missed"];

// Too common to explain. "है, meaning..." would only confuse.
const COMMON = new Set(
  "है हैं हूँ हो था थे थी में पर से को का के की ने और या भी ही तो न ना यह ये वह वे एक इस उस कि जो कर".split(" ").map(normalize)
);
const UNKIND = ["गलत", "ख़राब", "बुरा", "फेल", "बेवकूफ"].map(normalize);

const clean = (word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "");

/**
 * @param {{ text: string, outcomes: {outcome:string}[], before: {outcome:string}[]|null, uncertain: boolean }} attempt
 * @returns {{ kind: "none"|"praise"|"retry"|"coach", words: string[] }}
 *   none: we couldn't judge the reading. retry: only a first mismatch, so ask for another try.
 */
export function chooseCoaching({ text, outcomes, before, uncertain }) {
  if (uncertain) return { kind: "none", words: [] };

  // Outcomes are saved in the order that compareReading splits the sentence.
  const words = compareReading(text, "").words.map((w) => clean(w.word));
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

// words: [{ word, meaning }]. The wording works for a boy or a girl.
export function buildMessage({ name, kind, words }) {
  if (kind === "praise") return `${name} ने यह वाक्य बहुत अच्छा पढ़ा। शाबाशी दीजिए!`;
  const list = words.map(({ word, meaning }) => (meaning ? `${word}, यानी ${meaning}` : word)).join(", और ");
  return words.length === 1
    ? `${name} ने अच्छा पढ़ा, बस एक शब्द मुश्किल था: ${list}। इसे साथ में तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।`
    : `${name} ने अच्छा पढ़ा, बस दो शब्द मुश्किल थे: ${list}। इन्हें साथ में तीन-तीन बार बोलिए, फिर यह वाक्य दोबारा पढ़वाइए।`;
}
