// Turns the LLM's view of a retelling into something safe to say. There is no score:
// the child sees what they remembered, and the parent gets one question to ask.
import { isKind, isScript } from "./coaching.js";
import { normalize } from "./compareReading.js";
import { MESSAGES } from "./languages.js";

const MAX_SHOWN = 5;

/**
 * @param {{ told: { number: number, said: string }[], question: string } | null} reply from the LLM
 * @param {{ sentences: string[], retelling: string, parentLang: string }} page
 * @returns {{ remembered: string[], question: string }}
 */
export function checkRetelling(reply, { sentences, retelling, parentLang }) {
  const spoken = ` ${toWords(retelling).join(" ")} `;
  const used = new Set();
  const numbers = new Set();
  for (const { number, said } of Array.isArray(reply?.told) ? reply.told : []) {
    if (!Number.isInteger(number) || !sentences[number - 1] || typeof said !== "string") continue;
    // The LLM can be too generous, so it must quote the child, and each quote counts once.
    const quote = toWords(said).join(" ");
    if (quote.split(" ").length < 2 || !spoken.includes(` ${quote} `) || used.has(quote)) continue;
    used.add(quote);
    numbers.add(number);
  }
  const remembered = [...numbers].sort((a, b) => a - b).slice(0, MAX_SHOWN).map((n) => sentences[n - 1]);
  return { remembered, question: checkQuestion(reply?.question, parentLang) };
}

const toWords = (text) => text.split(/\s+/).map(normalize).filter(Boolean);

// One short, kind question in the parent's language, or our own if the LLM's can't be used.
function checkQuestion(question, parentLang) {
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
