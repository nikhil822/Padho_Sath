// Decides what to say to the parent. Fixed rules and fixed sentences.
// The LLM only offers a word's meaning, and only if it passes checkMeaning.
import { compareReading, normalize } from "./compareReading.js";
import { MESSAGES } from "./languages.js";

const MAX_WORDS = 2;
const NEEDS_WORK = ["mismatch", "missed"];

// Too common to explain. "है, meaning..." would only confuse.
const COMMON = new Set(
  ("है हैं हूँ हो था थे थी में पर से को का के की ने और या भी ही तो न ना यह ये वह वे एक इस उस कि जो कर उसे इसे मैं तुम हम आप नहीं बहुत माँ गए गया गई होता होती होते " +
    "a an the is am are was were be been i you he she it we they me him her us them my your his its our their this that these those of to in on at by for from with and or but so if as not no do does did has have had can will there").split(" ").map(normalize)
);
const UNKIND = ["गलत", "ख़राब", "बुरा", "फेल", "बेवकूफ", "wrong", "bad", "stupid", "dumb", "fail", "ଭୁଲ", "ଖରାପ", "ମନ୍ଦ", "ବୋକା", "ଫେଲ"].map(normalize);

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

const SCRIPT = {
  "hi-IN": /^[\p{Script=Devanagari}\s,-]+$/u,
  "en-IN": /^[\p{Script=Latin}\s,'’-]+$/u,
  "od-IN": /^[\p{Script=Oriya}\u200C\u200D\s,-]+$/u,
};

export const isScript = (text, lang) => SCRIPT[lang].test(text);
export const isKind = (text) => !text.split(/\s+/).some((word) => UNKIND.includes(normalize(word)));

// Returns a meaning that is safe to say aloud in the parent's language, or null.
export function checkMeaning(word, meaning, parentLang) {
  if (typeof meaning !== "string") return null;
  const text = meaning.trim().replace(/[।.]+$/, "").trim();
  const words = text.split(/\s+/).map(normalize);
  if (text.length < 2 || text.length > 60 || words.length > 8) return null;
  if (!isScript(text, parentLang)) return null;
  if (words.includes(normalize(word))) return null; // explains nothing
  if (!isKind(text)) return null;
  return text;
}

// The words worth explaining in a sentence.
export const wordsToExplain = (text) => [...new Set(splitWords(text))].filter((w) => w && !/\p{N}/u.test(w) && needsMeaning(w));

/**
 * Messages are lists of short parts, [{ text, lang }], spoken one after another.
 * The word itself is spoken in the book's language, everything else in the parent's.
 * @param {{ name: string, kind: "praise"|"coach", words: {word:string, meaning?:string}[],
 *   bookLang: string, parentLang: string }} input
 */
export function buildMessage({ name, kind, words, bookLang, parentLang }) {
  const say = MESSAGES[parentLang];
  const part = (text) => ({ text, lang: parentLang });
  if (kind === "praise") return [part(say.praise(name))];
  const one = words.length === 1;
  return [
    part(one ? say.oneWord(name) : say.twoWords(name)),
    ...words.flatMap(({ word, meaning }) => {
      // One language: one part, which sounds more natural.
      if (bookLang === parentLang) return part([say.word(word), meaning && say.meaning(meaning)].filter(Boolean).join(" "));
      return [{ text: MESSAGES[bookLang].word(word), lang: bookLang }, ...(meaning ? [part(say.meaning(meaning))] : [])];
    }),
    part(one ? say.practiseOne : say.practiseTwo),
  ];
}

// The parts that can be ready before the child reads.
export function reusableParts(name, parentLang) {
  const say = MESSAGES[parentLang];
  return [say.praise(name), say.oneWord(name), say.twoWords(name), say.practiseOne, say.practiseTwo].map((text) => ({
    text,
    lang: parentLang,
  }));
}
