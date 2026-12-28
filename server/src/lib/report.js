// The end-of-page report for the parent, worked out from saved outcomes. Fixed rules only.
import { needsMeaning, splitWords } from "./coaching.js";
import { MESSAGES } from "./languages.js";

/**
 * @param {{ sentenceId: string, text: string, outcomes: {outcome:string}[] }[]} attempts
 *   Clear readings only, with each sentence's attempts in time order.
 * @returns {{ skipped: string[], different: string[], improved: string[] }}
 *   skipped and different: how the word went last time. improved: needed work before, correct now.
 */
export function pageReport(attempts) {
  const words = new Map(); // "sentence:position" -> { word, last, struggled }
  for (const { sentenceId, text, outcomes } of attempts) {
    splitWords(text).forEach((word, i) => {
      const outcome = outcomes[i]?.outcome;
      if (!word || !outcome || outcome === "uncertain") return;
      const key = `${sentenceId}:${i}`;
      const struggled = words.get(key)?.struggled || outcome !== "correct";
      words.set(key, { word, last: outcome, struggled });
    });
  }

  const all = [...words.values()];
  // Common words like "है" go last, so the ones worth practising are seen first.
  const list = (test) =>
    [...new Set(all.filter(test).map((w) => w.word))].sort((a, b) => needsMeaning(b) - needsMeaning(a));
  const skipped = list((w) => w.last === "missed");
  const different = list((w) => w.last === "mismatch").filter((w) => !skipped.includes(w));
  const improved = list((w) => w.last === "correct" && w.struggled).filter(
    (w) => !skipped.includes(w) && !different.includes(w)
  );
  return { skipped, different, improved };
}

// Parts like a coaching message: [{ text, lang }]. Names at most two words.
export function reportMessage({ name, read, total, skipped, different, bookLang, parentLang }) {
  const say = MESSAGES[parentLang];
  const part = (text) => ({ text, lang: parentLang });
  const opening = part(read === total ? say.pageDone(name) : say.pagePart(name));
  const practise = [...skipped, ...different].slice(0, 2);
  if (!practise.length) return [opening, part(say.allWell)];
  return [
    opening,
    part(practise.length === 1 ? say.moreOne : say.moreTwo),
    ...practise.map((word) => ({ text: MESSAGES[bookLang].word(word), lang: bookLang })),
    part(say.together),
  ];
}
