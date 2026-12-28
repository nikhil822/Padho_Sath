import test from "node:test";
import assert from "node:assert/strict";
import { pageReport, reportMessage } from "../src/lib/report.js";

const read = (text, ...outcomes) => ({ sentenceId: text, text, outcomes: outcomes.map((outcome) => ({ outcome })) });
const ok = "correct";

test("the last reading decides, and progress is noticed", () => {
  const report = pageReport([
    read("राम स्कूल जाता है।", ok, "missed", "mismatch", "missed"),
    read("राम स्कूल जाता है।", ok, ok, "mismatch", "missed"),
    read("पेड़ बड़ा है।", "missed", ok, ok),
  ]);
  assert.deepEqual(report, { skipped: ["पेड़", "है"], different: ["जाता"], improved: ["स्कूल"] });
});

test("a word is listed once, under what needs most help", () => {
  const report = pageReport([
    read("राम आया।", "missed", ok),
    read("राम आया।", ok, ok),
    read("राम गया।", "mismatch", ok),
    read("राम सोया।", "missed", ok),
  ]);
  assert.deepEqual(report, { skipped: ["राम"], different: [], improved: [] });
});

test("words we couldn't check are left out", () => {
  assert.deepEqual(pageReport([read("5 आम।", "uncertain", ok)]), { skipped: [], different: [], improved: [] });
});

test("the message names at most two words and is never unkind", () => {
  const say = (input) => reportMessage(input).map((part) => part.text);
  const base = { bookLang: "hi-IN", parentLang: "hi-IN", name: "आरव", read: 5, total: 5, skipped: [], different: [] };
  assert.deepEqual(say(base), ["आरव ने पूरा पन्ना पढ़ लिया! बहुत बढ़िया!", "सारे शब्द अच्छे से पढ़े। शाबाशी दीजिए!"]);
  const message = say({ ...base, read: 3, skipped: ["पेड़"], different: ["जाता", "मीठा"] });
  assert.deepEqual(message, ["आरव ने आज अच्छी कोशिश की!", "इन दो शब्दों का थोड़ा और अभ्यास कीजिए।", "पेड़।", "जाता।", "साथ में तीन बार बोलिए।"]);
  assert.doesNotMatch(message.join(" "), /गलत|ग़लत|खराब/);

  const mixed = reportMessage({ ...base, bookLang: "en-IN", skipped: ["tree"] });
  assert.deepEqual(mixed.map((part) => part.lang), ["hi-IN", "hi-IN", "en-IN", "hi-IN"]);
  assert.equal(reportMessage({ ...base, parentLang: "en-IN" })[0].text, "आरव finished the whole page! Wonderful!");
});
