// Compares what the app marked with what a person heard. For `npm run accuracy`.
// The results file is plain text, one block for each reading:
//
//   [1a2b3c4d] reader 7c2e, 14:05, hi-IN
//   child: ? राम रोज़ सुबह* स्कूल जाता है।      * = the child misread or skipped this word
//   app:     राम रोज़ सुबह=missed स्कूल जाता है।
//
// "?" means nobody has checked it yet. "x" leaves the reading out.
import { compareReading } from "./compareReading.js";

const HEADER = /^\[(\w+)\] reader (\w+), (\d\d:\d\d), ([\w-]+)$/;
const MARKS = ["mismatch", "missed", "uncertain"];

const plain = (word) => word.replace(/[*=]/g, "");

// reading: { id, childId, time, bookLang, text, outcomes }. No names, and nothing about what was heard.
// Returns null if the marks don't fit the words.
export function toBlock({ id, childId, time, bookLang, text, outcomes }) {
  const words = compareReading(text, "").words.map(({ word }) => plain(word));
  if (words.length !== outcomes.length) return null;
  const marked = words.map((word, i) => (outcomes[i].outcome === "correct" ? word : `${word}=${outcomes[i].outcome}`));
  return `[${id.slice(0, 8)}] reader ${childId.slice(0, 4)}, ${time}, ${bookLang}\nchild: ? ${words.join(" ")}\napp:     ${marked.join(" ")}\n`;
}

export const savedIds = (file) => new Set([...file.matchAll(/^\[(\w+)\]/gm)].map(([, id]) => id));

// Returns [{ id, reader, lang, state: "checked"|"waiting"|"left out", words: [{ word, misread, mark }] }]
export function parseResults(file) {
  const lines = file.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
  const readings = [];
  for (let i = 0; i < lines.length; i += 3) {
    const [, id, reader, , lang] = lines[i].match(HEADER) ?? [];
    if (!id) throw new Error(`This line should start a reading: ${lines[i]}`);
    if (!lines[i + 1]?.startsWith("child:") || !lines[i + 2]?.startsWith("app:")) throw new Error(`[${id}] needs a child line, then an app line.`);

    const [, sign, said] = lines[i + 1].match(/^child:\s*(\?|x(?=\s|$))?\s*(.*)$/i);
    const state = sign === "?" ? "waiting" : sign ? "left out" : "checked";
    const app = lines[i + 2].slice("app:".length).trim().split(/\s+/).map((item) => {
      const [word, mark = "correct"] = item.split("=");
      if (mark !== "correct" && !MARKS.includes(mark)) throw new Error(`[${id}] has a mark we don't know: ${mark}`);
      return { word, mark };
    });
    const child = said.replace(/\s+\*/g, "*").split(/\s+/); // "word *" is fine too
    if (state === "checked" && child.map(plain).join(" ") !== app.map(({ word }) => word).join(" ")) {
      throw new Error(`[${id}] The words changed. Only add * after a word, and remove the "?".`);
    }
    readings.push({ id, reader, lang, state, words: app.map(({ word, mark }, n) => ({ word, mark, misread: Boolean(child[n]?.includes("*")) })) });
  }
  return readings;
}

/**
 * caught: misread words the app marked. falseAlarms: well-read words it marked.
 * falseMissed: the false alarms it was sure about, which go straight to practice. A mismatch only asks for another try.
 * unclear: readings the app didn't judge. Their words aren't in the other numbers.
 */
export function scoreAccuracy(readings) {
  const checked = readings.filter((r) => r.state === "checked");
  const judged = checked.filter((r) => r.words.some((w) => w.mark !== "uncertain"));
  const words = judged.flatMap((r) => r.words).filter((w) => w.mark !== "uncertain");
  const count = (test) => words.filter(test).length;
  return {
    readers: new Set(checked.map((r) => r.reader)).size,
    readings: checked.length,
    unclear: checked.length - judged.length,
    misread: count((w) => w.misread),
    caught: count((w) => w.misread && w.mark !== "correct"),
    wellRead: count((w) => !w.misread),
    falseAlarms: count((w) => !w.misread && w.mark !== "correct"),
    falseMissed: count((w) => !w.misread && w.mark === "missed"),
  };
}
