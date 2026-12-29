// Turns a parsed page into clean text, and text into sentences. Fixed rules, no LLM.

const SKIP = new Set(["header", "footer", "footnote", "page-number", "folio", "formula", "advertisement"]);
// Pictures come back as a written description, which isn't on the page.
const VISUAL = /table|image|photo|chart|diagram|caption|signature/;
const TITLE = /title|headline/;
const ENDS = /[।॥?!.]/;
const ENDED = /[।॥?!.]["”’')]*$/;
const MARKER = /^\(?(?:\d{1,2}|[०-९]{1,2}|[a-zA-Z]|[क-ङ])[.)]\s+/; // "1. " or "(क) "
const BLANK = /_{2,}|\.{4,}|…{2,}/; // a gap to fill in
// A Hindi sentence that ends with one of these is complete, even if its । wasn't read.
const FINISHED = /(?:^|\s)(?:है|हैं|हूँ|हूं|हो|था|थी|थे|थीं|गया|गई|गयी|गए|गये)$/;
const SAID = /कहा|पूछा|पूछी|बोल|सोचा|पुकार|चिल्ला/;
const LONG = 20; // words. A child has 25 seconds per recording.

const words = (text) => text.split(/\s+/);

// One block as lines: a paragraph is one line, a poem is a line for each of its lines.
function blockLines(text) {
  let lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  if (!ENDS.test(text)) return lines; // a poem has no full stops
  if (lines.some((line) => MARKER.test(line))) {
    // A list: each marker starts a new item.
    const items = [];
    for (const line of lines) {
      if (MARKER.test(line) || !items.length) items.push(line.replace(MARKER, ""));
      else items[items.length - 1] += ` ${line}`;
    }
    return items;
  }
  // The lines of a paragraph are about as wide as each other, so a short first line is a heading.
  const widest = Math.max(...lines.map((line) => line.length));
  if (lines.length > 1 && !ENDED.test(lines[0]) && lines[0].length < widest / 2) lines = lines.slice(1);
  return [lines.join(" ")];
}

// documents: from Document AI's /results. An empty line marks where a heading was.
export function blocksToText(documents) {
  const blocks = documents
    .flatMap((doc) => doc.pages ?? [])
    .sort((a, b) => a.page_num - b.page_num)
    .flatMap((page) => [...(page.blocks ?? [])].sort((a, b) => a.reading_order - b.reading_order))
    .map(({ layout_tag: tag = "", text = "" }) => ({ tag, lines: blockLines(text) }))
    .filter(({ tag, lines }) => lines.length && !SKIP.has(tag) && !VISUAL.test(tag));

  // Some first books have only large print, which is read as titles.
  if (blocks.every(({ tag }) => TITLE.test(tag))) return blocks.flatMap(({ lines }) => lines).join("\n");

  const hasSentences = blocks.some(({ tag, lines }) => !TITLE.test(tag) && lines.some((line) => ENDS.test(line)));
  const loose = (block) => block && !TITLE.test(block.tag) && block.lines.length === 1 && !ENDS.test(block.lines[0]);
  return blocks
    .flatMap((block, i) => {
      if (TITLE.test(block.tag)) return [""];
      // One line alone with no full stop is a label or a word list. Several in a row are a poem.
      if (hasSentences && loose(block) && !loose(blocks[i - 1]) && !loose(blocks[i + 1])) return [""];
      return block.lines;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trimEnd();
}

// Breaks a very long sentence at the comma nearest its middle, so no piece is tiny.
function shorten(sentence) {
  const all = words(sentence);
  if (all.length <= LONG) return [sentence];
  const middle = all.length / 2;
  const [cut] = all
    .map((word, i) => (/[,;]$/.test(word) ? i + 1 : 0))
    .filter((n) => n >= 4 && all.length - n >= 4)
    .sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  if (!cut) return [sentence];
  return [all.slice(0, cut), all.slice(cut)].flatMap((part) => shorten(part.join(" ")));
}

// After । ॥ ? ! and any closing quote; after a full stop and a space, so 2.5 stays whole.
// Not after "Dr.", "डॉ." or an initial, and not before a small letter ("Come in!" said Meera).
const BREAK =
  /(?<=[।॥?!]["”’')]*)(?!["”’')।॥?!]|\s*[a-z])\s*|(?<=\.["”’')]*)(?<!(?<![\p{L}\p{M}])(?:Mr|Mrs|Ms|Dr|St|[A-HJ-Z]|डॉ|श्री|श्रीमती|पं|प्रो|सुश्री)\.)(?<!\.\.)(?!\s*[a-z])\s+/u;

function splitLine(line) {
  const pieces = [];
  for (const piece of line.split(BREAK).map((s) => s.trim()).filter((s) => /\p{L}/u.test(s))) {
    const last = pieces.at(-1);
    // “मैं क्या करूँ?” कौए ने सोचा।
    if (last && /["”’']$/.test(last) && words(piece).length <= 5 && SAID.test(piece) && !/[,“"]/.test(piece)) pieces[pieces.length - 1] = `${last} ${piece}`;
    else pieces.push(piece);
  }
  return pieces;
}

// Only the letters, with a space at each end, so whole words can be looked for.
const lettersOf = (text) => ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()} `;

export function splitSentences(text) {
  const lines = text.normalize("NFC").split("\n").map((line) => line.replace(/\s+/g, " ").trim());
  const found = [];
  let cut = null; // the start of a sentence that a column or a photo cut off

  for (const line of lines) {
    let pieces = splitLine(line);
    if (cut && pieces.length && ENDS.test(line)) {
      const next = lettersOf(pieces[0]);
      // Photos can overlap. Then this line starts with something we already have.
      const overlap = next.startsWith(lettersOf(cut)) || found.some((s) => lettersOf(s).includes(next));
      if (!overlap) pieces = splitLine(`${cut} ${line}`);
    }
    cut = null;
    const end = pieces.at(-1);
    if (pieces.length > 1 && !ENDED.test(end) && !FINISHED.test(end)) cut = pieces.pop();
    found.push(...pieces);
  }

  const seen = new Set();
  return found
    .filter((sentence) => {
      const letters = lettersOf(sentence);
      if (BLANK.test(sentence) || seen.has(letters)) return false;
      seen.add(letters);
      // The end of a sentence that another photo shows in full.
      return words(sentence).length < 4 || !found.some((other) => ENDED.test(other) && lettersOf(other) !== letters && lettersOf(other).endsWith(letters));
    })
    .flatMap(shorten);
}
