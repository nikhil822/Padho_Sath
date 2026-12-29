// Turns the LLM's view of a retelling into something safe to say. There is no score:
// the child sees what they remembered, and the parent gets one question to ask.
import { isKind, isScript } from "./coaching.js";
import { normalize } from "./compareReading.js";
import { MESSAGES } from "./languages.js";

const MAX_PAIRS = 12; // one retelling is at most 25 seconds
const MAX_SHOWN = 5;

/**
 * The sentences the LLM says the child told, with the child's words for each.
 * The LLM can be too generous, so it must quote the child, and each quote counts once.
 * @param {{ told: { number: number, said: string }[] } | null} reply from the LLM
 * @returns {{ number: number, sentence: string, said: string }[]} Still to be checked for meaning.
 */
export function quotedPairs(reply, { sentences, retelling }) {
  const spoken = ` ${toWords(retelling).join(" ")} `;
  const used = new Set();
  const pairs = [];
  for (const { number, said } of Array.isArray(reply?.told) ? reply.told : []) {
    if (!Number.isInteger(number) || !sentences[number - 1] || typeof said !== "string") continue;
    const quote = toWords(said).join(" ");
    if (quote.split(" ").length < 2 || !spoken.includes(` ${quote} `) || used.has(quote)) continue;
    used.add(quote);
    pairs.push({ number, sentence: sentences[number - 1], said });
  }
  return pairs.slice(0, MAX_PAIRS);
}

// same: true or false for each pair, or null if the check failed. Then nothing is shown.
export function rememberedSentences(pairs, same) {
  const sure = new Map(pairs.filter((_, i) => same?.[i] === true).map((pair) => [pair.number, pair.sentence]));
  return [...sure].sort(([a], [b]) => a - b).slice(0, MAX_SHOWN).map(([, sentence]) => sentence);
}

const toWords = (text) => text.split(/\s+/).map(normalize).filter(Boolean);

// One short, kind question in the parent's language, or our own if the LLM's can't be used.
export function checkQuestion(question, parentLang) {
  const fallback = MESSAGES[parentLang].anythingElse;
  if (typeof question !== "string") return fallback;
  const text = question.trim();
  const plain = text.replace(/[?,.।"'“”‘’\d]/g, " ").trim();
  const fits = plain.length >= 5 && text.length <= 120 && /^[^?]+\?$/.test(text);
  return fits && isScript(plain, parentLang) && isKind(plain) ? text : fallback;
}

// Parts like a coaching message: [{ text, lang }].
export function retellMessage({ name, remembered, question, parentLang }) {
  const say = MESSAGES[parentLang];
  return [remembered.length ? say.remembered(name) : say.retellTried(name), say.askThis, question].map((text) => ({
    text,
    lang: parentLang,
  }));
}
