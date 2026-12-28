// Turns a parsed page into clean text, and text into sentences.

const SKIP = new Set(["header", "footer", "footnote", "page-number", "folio", "formula", "advertisement"]);
// Pictures come back as a written description, which isn't on the page.
const VISUAL = /table|image|photo|chart|diagram|caption|signature/;
const ENDS = /[।॥?!.]/;
const LONG = 20; // words. A child has 25 seconds per recording.

// documents: from Document AI's /results
export function blocksToText(documents) {
  return documents
    .flatMap((doc) => doc.pages ?? [])
    .sort((a, b) => a.page_num - b.page_num)
    .flatMap((page) => [...(page.blocks ?? [])].sort((a, b) => a.reading_order - b.reading_order))
    .filter(({ layout_tag: tag = "" }) => !SKIP.has(tag) && !VISUAL.test(tag))
    .map(({ text = "" }) => {
      const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
      // A paragraph breaks lines mid-sentence, so join them.
      // A poem has no full stops, and each line is read on its own.
      return lines.join(ENDS.test(text) ? " " : "\n");
    })
    .filter(Boolean)
    .join("\n");
}

const wordCount = (text) => text.split(/\s+/).length;

// Breaks a very long sentence at its commas.
function shorten(sentence) {
  if (wordCount(sentence) <= LONG) return [sentence];
  const parts = [];
  for (const piece of sentence.split(/(?<=[,;])\s+/)) {
    const last = parts.at(-1);
    if (last && wordCount(`${last} ${piece}`) <= LONG) parts[parts.length - 1] = `${last} ${piece}`;
    else parts.push(piece);
  }
  return parts;
}

export function splitSentences(text) {
  return text
    .normalize("NFC")
    // After । ॥ ? ! and any closing quote; after a full stop and a space (so 2.5 stays whole, and so does "Mr. Rao"); at new lines.
    .split(/(?<=[।॥?!]["”’')]*)(?!["”’')।॥?!])\s*|(?<=\.["”’')]*)(?<!\b(?:Mr|Mrs|Ms|Dr|St)\.)\s+|\n+/u)
    .map((s) => s.trim())
    .filter((s) => /\p{L}/u.test(s))
    .flatMap(shorten);
}
