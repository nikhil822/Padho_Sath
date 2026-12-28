// Records the app's fixed messages once, so they're free and work while the server sleeps.
// Run `npm run clips` after changing a voice or a message. Costs about 3 rupees a language.
// For one language only: npm run clips -- en-IN
import { mkdir, writeFile } from "node:fs/promises";
import { STRINGS } from "../../client/src/strings.js";
import { speak } from "../src/sarvam/tts.js";

const LANGS = process.argv[2] ? [process.argv[2]] : Object.keys(STRINGS);

const messages = (t) => ({
  consent: [t.consentIntro, t.consentVoice, t.consentPhoto, t.consentName, t.consentHow].join(" "),
  waking: t.waking,
  down: t.down,
  readingPhoto: t.readingPhoto,
  checkText: `${t.checkText} ${t.checkTextHint}`,
  bookLanguage: t.bookLanguage,
  unclear: t.unclear,
  noSpeech: t.noSpeech,
  retry: t.retry,
  practiseTogether: t.practiseTogether,
  reviewsDue: t.reviewsDue,
  reviewsWaiting: t.reviewsWaiting,
  reviewsDone: t.reviewsDone,
  retellPrompt: t.retellPrompt,
  retellNoSpeech: t.retellNoSpeech,
  askMore: t.askMore,
  ...Object.fromEntries(Object.entries(t.errors).map(([code, text]) => [`error-${code}`, text])),
});

for (const lang of LANGS) {
  const folder = new URL(`../../client/public/voice/${lang.slice(0, 2)}/`, import.meta.url);
  await mkdir(folder, { recursive: true });
  const clips = Object.entries(messages(STRINGS[lang]));
  // Five at a time, to stay well under Sarvam's rate limit.
  for (let i = 0; i < clips.length; i += 5) {
    await Promise.all(
      clips.slice(i, i + 5).map(async ([name, text]) => writeFile(new URL(`${name}.mp3`, folder), await speak(text, 0.9, lang)))
    );
  }
  console.log(`Saved ${clips.length} clips in ${lang}`);
}
