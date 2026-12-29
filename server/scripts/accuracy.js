// Measures the app against a person's ears.
//   npm run accuracy -- add      copies the last 24 hours of readings into accuracy/results.txt, to be checked
//   npm run accuracy -- add 3    only the last 3 hours
//   npm run accuracy             shows the numbers
import { readFile, writeFile } from "node:fs/promises";
import { connect } from "../src/db/connect.js";
import { parseResults, savedIds, scoreAccuracy, toBlock } from "../src/lib/accuracy.js";

const FILE = process.env.ACCURACY_FILE ?? new URL("../accuracy/results.txt", import.meta.url);
const HELP = `# What a person heard, beside what the app marked. No names, no audio.
# For each reading: put * after every word the child misread or skipped, then remove the "?".
# If every word was read well, only remove the "?". To leave a reading out, change "?" to "x".
# If the child corrected a word before going on, count it as read well.
`;

const file = await readFile(FILE, "utf8").catch((err) => {
  if (err.code === "ENOENT") return HELP;
  throw err;
});

if (process.argv[2] === "add") {
  const hours = Number(process.argv[3] ?? 24);
  if (!(hours > 0)) throw new Error("Hours should be a number, such as: npm run accuracy -- add 3");
  const { store, close } = connect(process.env.DATABASE_URL);
  const readings = await store.listReadings(hours).finally(close);
  const saved = savedIds(file);
  const all = readings.filter(({ id }) => !saved.has(id.slice(0, 8))).map(toBlock);
  const blocks = all.filter(Boolean);
  // Only ever adds, so readings already checked stay as they are.
  if (blocks.length) await writeFile(FILE, `${file.trimEnd()}\n\n${blocks.join("\n")}`);
  console.log(`Added ${blocks.length} readings to accuracy/results.txt.`);
  if (blocks.length < all.length) console.log(`Skipped ${all.length - blocks.length} whose marks don't fit their words.`);
} else {
  const readings = parseResults(file);
  const waiting = readings.filter((r) => r.state === "waiting").length;
  const share = (part, all) => (all ? `${part} of ${all} (${Math.round((100 * part) / all)}%)` : "none yet");
  const show = (title, list) => {
    const s = scoreAccuracy(list);
    console.log(`\n${title}: ${s.readings} readings by ${s.readers} ${s.readers === 1 ? "reader" : "readers"}`);
    console.log(`  Misread words caught:  ${share(s.caught, s.misread)}`);
    console.log(`  False alarms:          ${share(s.falseAlarms, s.wellRead)} of the words read well`);
    console.log(`    sent to practice:    ${s.falseMissed}. The others only ask for another try`);
    console.log(`  Asked to read again:   ${share(s.unclear, s.readings)} readings the app couldn't judge`);
  };
  const checked = readings.filter((r) => r.state === "checked");
  if (!checked.length) console.log("No checked readings yet.");
  else {
    show("All", checked);
    const langs = [...new Set(checked.map((r) => r.lang))];
    if (langs.length > 1) for (const lang of langs) show(lang, checked.filter((r) => r.lang === lang));
  }
  if (waiting) console.log(`\n${waiting} readings still have a "?" and aren't counted.`);
}
