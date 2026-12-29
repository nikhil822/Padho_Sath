import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { blocksToText, splitSentences } from "../src/lib/pageText.js";

// A real Document AI reply, for a page written for this project.
const page = JSON.parse(readFileSync(new URL("./fixtures/parse-sample.json", import.meta.url)));

test("a parsed page becomes sentences, without headings, page numbers or picture descriptions", () => {
  assert.deepEqual(splitSentences(blocksToText(page.documents)), [
    "मीना के घर के पीछे एक आम का पेड़ था।",
    "वह रोज़ सुबह उसे पानी देती थी।",
    "एक दिन पेड़ पर एक छोटी चिड़िया आई।",
    "मीना ने पूछा, “तुम कहाँ रहती हो?”",
    "चिड़िया चहकने लगी!",
    "चिड़िया रानी आओ ना",
    "मीठा गीत सुनाओ ना",
    "आम पके हैं डाली पर",
    "थोड़े तुम भी खाओ ना",
  ].map((s) => s.normalize("NFC")));
});

test("blocks are put in reading order", () => {
  const blocks = [
    { text: "दो।", layout_tag: "paragraph", reading_order: 2 },
    { text: "एक।", layout_tag: "paragraph", reading_order: 1 },
  ];
  assert.equal(blocksToText([{ pages: [{ page_num: 1, blocks }] }]), "एक।\nदो।");
  assert.equal(blocksToText([{ status: "failed" }]), "");
});

test("sentences split at । ? ! and full stops, but not inside numbers", () => {
  assert.deepEqual(splitSentences("राम आया।सीता कहाँ है?? वाह! दाम 2.5 रुपये है. ठीक है"), [
    "राम आया।", "सीता कहाँ है??", "वाह!", "दाम 2.5 रुपये है.", "ठीक है",
  ]);
});

test("pieces with no letters are dropped", () => {
  assert.deepEqual(splitSentences("।।\n 14 \n***\n"), []);
});

test("a very long sentence is broken at commas", () => {
  const part = "राम और श्याम सुबह जल्दी उठकर बाग में गए और खेले"; // 11 words
  assert.deepEqual(splitSentences(`${part}, ${part}, ${part}।`), [`${part},`, `${part},`, `${part}।`]);
});

test("English sentences are split, but not after Mr. or Dr.", () => {
  assert.deepEqual(splitSentences('Mr. Rao is here. "Come in!" said Meera. It costs 2.5 rupees.'), [
    "Mr. Rao is here.", '"Come in!" said Meera.', "It costs 2.5 rupees.",
  ]);
});

// A real reply for a two-photo lesson written for this project: two columns, a poem and exercises.
const lesson = JSON.parse(readFileSync(new URL("./fixtures/parse-lesson.json", import.meta.url)));
const nfc = (list) => list.map((s) => s.normalize("NFC"));
const pageOf = (...blocks) => blocksToText([{ pages: [{ page_num: 1, blocks: blocks.map(([layout_tag, text], i) => ({ layout_tag, text, reading_order: i })) }] }]);

test("a lesson has no headings, cut sentences, blanks to fill or word lists", () => {
  const text = `${blocksToText(lesson.photo1)}\n${blocksToText(lesson.photo2)}`;
  assert.deepEqual(splitSentences(text), nfc([
    "गर्मी के दिन थे।",
    "एक कौआ बहुत प्यासा था।",
    "वह पानी की खोज में इधर-उधर उड़ रहा था।",
    "उसने एक बगीचे में घड़ा देखा।",
    "घड़े में पानी बहुत कम था और कौए की चोंच वहाँ तक नहीं पहुँच रही थी।", // cut by the column
    "उसने डॉ. राव के घर के पास कुछ कंकड़ देखे।",
    "“मैं क्या करूँ?” कौए ने सोचा।",
    "फिर उसने एक-एक करके कंकड़ घड़े में डाले।",
    "पानी धीरे-धीरे ऊपर आ गया।", // cut between the photos
    "कौए ने पानी पिया और खुश होकर उड़ गया।",
    "काला कौआ आता है",
    "काँव-काँव वह गाता है",
    "सबको रोज़ जगाता है",
    "कौआ क्या खोज रहा था?",
    "घड़ा कहाँ रखा था?",
  ]));
});

test("the same photo twice gives each sentence once", () => {
  const text = blocksToText(lesson.photo2);
  assert.deepEqual(splitSentences(`${text}\n${text}`), splitSentences(text));
});

test("photos that overlap don't repeat or mix sentences", () => {
  assert.deepEqual(splitSentences("राम घर आया। माँ खुश हुई। फिर राम ने खाना\nमाँ खुश हुई। फिर राम ने खाना खाया।"), nfc([
    "राम घर आया।", "माँ खुश हुई।", "फिर राम ने खाना खाया।",
  ]));
  assert.deepEqual(splitSentences("राम आया। पेड़ पर एक छोटी\nपेड़ पर एक छोटी चिड़िया थी।"), nfc(["राम आया।", "पेड़ पर एक छोटी चिड़िया थी।"]));
});

test("a sentence cut off at the end of the last photo is left out", () => {
  assert.deepEqual(splitSentences("राम घर आया। फिर उसने अपनी"), nfc(["राम घर आया।"]));
  assert.deepEqual(splitSentences("Ravi came home. Then he took his"), ["Ravi came home."]);
});

test("a heading between two paragraphs keeps them apart", () => {
  const text = pageOf(["paragraph", "राम आया। फिर वह अपने"], ["section-title", "नया पाठ"], ["paragraph", "सीता आई।"]);
  assert.deepEqual(splitSentences(text), nfc(["राम आया।", "सीता आई।"]));
});

test("a page with only large titles still gives its text", () => {
  assert.deepEqual(splitSentences(pageOf(["headline", "यह राम है।"], ["headline", "यह घर है।"])), nfc(["यह राम है।", "यह घर है।"]));
});

test("a poem read as one block for each line is kept", () => {
  const text = pageOf(["paragraph", "राम आया।"], ["paragraph", "मछली जल की रानी है"], ["paragraph", "जीवन उसका पानी है"]);
  assert.deepEqual(splitSentences(text), nfc(["राम आया।", "मछली जल की रानी है", "जीवन उसका पानी है"]));
});

test("a short sentence that is part of a longer one is kept", () => {
  assert.deepEqual(splitSentences("फिर वह आया। वह आया। वह गया।"), nfc(["फिर वह आया।", "वह आया।", "वह गया।"]));
});

test("initials and short forms don't end a sentence", () => {
  assert.deepEqual(splitSentences("A. P. J. Abdul Kalam was a scientist. He loved books."), ["A. P. J. Abdul Kalam was a scientist.", "He loved books."]);
  assert.deepEqual(splitSentences("श्री. वर्मा आए। वे बैठे।"), nfc(["श्री. वर्मा आए।", "वे बैठे।"]));
});

test("a long sentence isn't left with a tiny last piece", () => {
  const long = "राम और श्याम सुबह जल्दी उठकर बाग में गए, फिर उन्होंने मिलकर बहुत सारे मीठे आम तोड़े और खाए, और सो गए।";
  assert.deepEqual(splitSentences(long), nfc(["राम और श्याम सुबह जल्दी उठकर बाग में गए,", "फिर उन्होंने मिलकर बहुत सारे मीठे आम तोड़े और खाए, और सो गए।"]));
});

test("who said it stays with the quote, but a new speaker is a new sentence", () => {
  assert.deepEqual(splitSentences("राम ने कहा, “मैं घर जाऊँगा।” माँ बोली, “ठीक है।” “चलो!” राम बोला।"), nfc([
    "राम ने कहा, “मैं घर जाऊँगा।”", "माँ बोली, “ठीक है।”", "“चलो!” राम बोला।",
  ]));
});

// Sarvam's replies hold temporary links to the uploaded file. Take them out before saving one here.
test("saved replies hold no links", () => {
  const folder = new URL("./fixtures/", import.meta.url);
  for (const name of readdirSync(folder)) {
    assert.doesNotMatch(readFileSync(new URL(name, folder), "utf8"), /https?:\/\/|X-Amz/i, name);
  }
});
