// Compares the sentence a child should read with what Saaras heard.
// Plain JavaScript, no dependencies. Tuned for Hindi (Devanagari).

const GAP_COST = 0.6;        // cost of a missed or extra word
const CORRECT_AT = 0.85;     // similarity at or above this counts as correct
const CLOSE_AT = 0.5;        // similarity at or above this is "close"
const LONG_PAUSE_SEC = 1.5;  // silence before a word that suggests a struggle

// Spellings that sound the same. Saaras often picks a different one from the book.
const SAME_SOUND = [
  // English short forms: "do not" for "don't"
  [/^can['’]t$/, "cannot"],
  [/^won['’]t$/, "willnot"],
  [/n['’]t$/, "not"],
  [/['’]ll$/, "will"],
  [/['’]re$/, "are"],
  [/['’]ve$/, "have"],
  [/['’]d$/, "would"],
  [/^i['’]m$/, "iam"],
  [/^let['’]?s$/, "letus"],
  [/^it['’]?s$/, "itis"],
  [/^(he|she|that|there|here|what|where|who)['’]s$/, "$1is"],
  // British and American: "color" for "colour"
  [/(?<=col|fav|neighb|flav|harb|hon|lab|hum)our/, "or"],
  [/(?<=cent|theat|met|lit|fib)re(?=s?$)/, "er"],
  [/^grey/, "gray"],
  [/^tyre/, "tire"],
  [/^plough/, "plow"],
  [/^jewellery$/, "jewelry"],
  [/^mr$/, "mister"],
  [/^dr$/, "doctor"],
  [/^ok$/, "okay"],
  // Hindi
  [/\u093C/g, ""],                           // nukta: ज़ -> ज
  [/\u0901/g, "\u0902"],                     // chandrabindu -> anusvara: माँ -> मां
  [/ङ्(?=[क-घ])|ञ्(?=[च-झ])|ण्(?=[ट-ढ])|न्(?=[त-ध])|म्(?=[प-भ])/g, "\u0902"], // हिन्दी -> हिंदी
  [/(?<=[^्])ये/g, "ए"],                      // गये -> गए
  [/(?<=[^्])यी/g, "ई"],                      // नयी -> नई
  [/^छ(ः|ह)$/, "छ"],                          // छः, छह
  [/ः/g, ""],                                 // दुःख -> दुख
];

// Remove differences that are spelling or punctuation, not reading mistakes.
export function normalize(word) {
  const plain = word
    .normalize("NFC")
    .toLowerCase()
    .replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ""); // outer punctuation, so the rules see the word's end
  return SAME_SOUND
    .reduce((text, [from, to]) => text.replace(from, to), plain)
    .replace(/[^\p{L}\p{M}\p{N}]/gu, ""); // punctuation, danda, joiners
}

function tokenize(text) {
  return text
    .split(/[\s\-–—]+/)
    .map((raw) => ({ raw, norm: normalize(raw) }))
    .filter((t) => t.norm);
}

function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = row;
  }
  return prev[b.length];
}

function similarity(a, b) {
  const x = [...a];
  const y = [...b];
  return 1 - editDistance(x, y) / Math.max(x.length, y.length, 1);
}

function labelFor(score) {
  if (score >= CORRECT_AT) return "correct";
  return score >= CLOSE_AT ? "close" : "different";
}

/**
 * @param {string} expectedText  the printed sentence
 * @param {string} heardText     Saaras transcript (verbatim mode)
 * @param {{text:string,start:number,end:number}[]} [timedWords] Saaras `words`
 * @returns {{words: object[], extras: string[], practice: string[], accuracy: number|null}}
 *
 * Labels: correct | close | different | missed | unchecked (contains digits)
 */
export function compareReading(expectedText, heardText, timedWords = []) {
  const exp = tokenize(expectedText);
  // Prefer timed words, so each heard word keeps its start and end time.
  const heard = timedWords.length
    ? timedWords.flatMap((w) =>
        tokenize(w.text).map((t) => ({ ...t, start: w.start, end: w.end }))
      )
    : tokenize(heardText);

  const n = exp.length;
  const m = heard.length;
  const cost = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity));
  const step = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null));
  cost[0][0] = 0;

  const relax = (i, j, value, move) => {
    if (value < cost[i][j]) {
      cost[i][j] = value;
      step[i][j] = move;
    }
  };

  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      if (i && j) {
        const s = similarity(exp[i - 1].norm, heard[j - 1].norm);
        relax(i, j, cost[i - 1][j - 1] + 1 - s, { e: 1, h: 1, s });
      }
      // Same words, different spacing: "कर के" and "करके" are not mistakes.
      if (i > 1 && j) {
        const s = similarity(exp[i - 2].norm + exp[i - 1].norm, heard[j - 1].norm);
        if (s >= CORRECT_AT) relax(i, j, cost[i - 2][j - 1] + 1 - s + 0.05, { e: 2, h: 1, s });
      }
      if (i && j > 1) {
        const s = similarity(exp[i - 1].norm, heard[j - 2].norm + heard[j - 1].norm);
        if (s >= CORRECT_AT) relax(i, j, cost[i - 1][j - 2] + 1 - s + 0.05, { e: 1, h: 2, s });
      }
      if (i) relax(i, j, cost[i - 1][j] + GAP_COST, { e: 1, h: 0, s: 0 });
      if (j) relax(i, j, cost[i][j - 1] + GAP_COST, { e: 0, h: 1, s: 0 });
    }
  }

  const words = [];
  const extras = [];
  for (let i = n, j = m; i || j; ) {
    const { e, h, s } = step[i][j];
    const said = heard.slice(j - h, j);
    if (!e) {
      extras.unshift(said[0].raw);
    } else {
      const before = heard[j - h - 1];
      const pause =
        h && before?.end != null && said[0].start != null ? said[0].start - before.end : 0;
      const group = exp.slice(i - e, i).map((t, k) => ({
        word: t.raw,
        heard: said.map((w) => w.raw).join(" ") || null,
        label: /\p{N}/u.test(t.norm) ? "unchecked" : h ? labelFor(s) : "missed",
        longPause: k === 0 && pause >= LONG_PAUSE_SEC,
      }));
      words.unshift(...group);
    }
    i -= e;
    j -= h;
  }

  const checked = words.filter((w) => w.label !== "unchecked");
  const correct = checked.filter((w) => w.label === "correct");
  return {
    words,
    extras, // repeats and fillers: show them, but don't count them as mistakes
    practice: words
      .filter((w) => w.longPause || !["correct", "unchecked"].includes(w.label))
      .map((w) => w.word),
    accuracy: checked.length ? correct.length / checked.length : null,
  };
}