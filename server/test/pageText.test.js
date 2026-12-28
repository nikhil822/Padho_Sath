import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { blocksToText, splitSentences } from "../src/lib/pageText.js";

// A real Document AI reply, for a page written for this project.
const page = JSON.parse(readFileSync(new URL("./fixtures/parse-sample.json", import.meta.url)));

test("a parsed page becomes sentences, without headers, page numbers or picture descriptions", () => {
  assert.deepEqual(splitSentences(blocksToText(page.documents)), [
    "मीना का आम का पेड़",
    "मीना के घर के पीछे एक आम का पेड़ था।",
    "वह रोज़ सुबह उसे पानी देती थी।",
    "एक दिन पेड़ पर एक छोटी चिड़िया आई।",
    "मीना ने पूछा, “तुम कहाँ रहती हो?”",
    "चिड़िया चहकने लगी!",
    "कविता",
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
    "Mr. Rao is here.", '"Come in!"', "said Meera.", "It costs 2.5 rupees.",
  ]);
});
